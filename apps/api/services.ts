import type { Store } from './database.js';
import { fail, id, loanState, now, safeUserFields, today } from './domain.js';
import { config } from './config.js';

export function getUser(db: Store, userId: string) {
  return db.get(`SELECT ${safeUserFields} FROM users WHERE id=? AND deleted_at IS NULL`, userId);
}
export function users(db: Store) {
  return db
    .all(
      `SELECT ${safeUserFields} FROM users WHERE role='student' AND deleted_at IS NULL ORDER BY student_code`,
    )
    .map((u) => ({
      ...u,
      classes: db.all(
        'SELECT c.* FROM classes c JOIN enrollments e ON e.class_id=c.id WHERE e.user_id=? ORDER BY c.code',
        u.id,
      ),
      ...db.get(
        'SELECT count(*) total_loans, sum(CASE WHEN returned_on IS NULL THEN 1 ELSE 0 END) active_loans FROM loans WHERE user_id=?',
        u.id,
      ),
    }));
}
export function books(db: Store) {
  return db.all('SELECT * FROM books WHERE deleted_at IS NULL ORDER BY code').map((b) => {
    const copies = db.all(
      `SELECT c.id,c.code,CASE WHEN l.id IS NULL THEN 1 ELSE 0 END available FROM book_copies c LEFT JOIN loans l ON l.copy_id=c.id AND l.returned_on IS NULL WHERE c.book_id=? AND c.retired=0 ORDER BY c.code`,
      b.id,
    );
    return {
      ...b,
      copies,
      total: copies.length,
      available: copies.filter((c) => c.available).length,
      borrowed: copies.filter((c) => !c.available).length,
    };
  });
}
export function loans(db: Store, userId?: string) {
  return db
    .all(
      `SELECT l.*,b.title,b.author,b.cover,b.id book_id,c.code copy_code,u.name user_name,u.student_code,u.reader_code
    FROM loans l JOIN book_copies c ON c.id=l.copy_id JOIN books b ON b.id=c.book_id JOIN users u ON u.id=l.user_id
    ${userId ? 'WHERE l.user_id=?' : ''} ORDER BY l.borrowed_on DESC,l.code DESC`,
      ...(userId ? [userId] : []),
    )
    .map((l) => ({
      ...l,
      ...loanState(l.due_on, l.returned_on, config.nearDueDays),
      renewal:
        db.get(
          'SELECT * FROM renewal_requests WHERE loan_id=? ORDER BY created_at DESC,id DESC LIMIT 1',
          l.id,
        ) || null,
    }));
}
export function session(db: Store, sessionId: string) {
  return (
    db.get(
      'SELECT s.*,c.name class_name,c.code class_code FROM course_sessions s JOIN classes c ON c.id=s.class_id WHERE s.id=?',
      sessionId,
    ) || fail(404, 'Không tìm thấy buổi học.')
  );
}
export function roster(db: Store, s: any) {
  const sql =
    s.status === 'planned'
      ? 'SELECT u.id,u.name,u.student_code,0 present,NULL marked_at,NULL source FROM users u JOIN enrollments e ON e.user_id=u.id WHERE e.class_id=? ORDER BY u.student_code'
      : `SELECT u.id,u.name,u.student_code,COALESCE(a.present,0) present,a.marked_at,a.source FROM session_roster r JOIN users u ON u.id=r.user_id LEFT JOIN attendance a ON a.session_id=r.session_id AND a.user_id=r.user_id WHERE r.session_id=? ORDER BY u.student_code`;
  return db.all(sql, s.status === 'planned' ? s.class_id : s.id);
}
export function classes(db: Store, user: any) {
  return db
    .all(
      `SELECT c.* FROM classes c ${user.role === 'student' ? 'JOIN enrollments e ON e.class_id=c.id WHERE e.user_id=?' : ''} ORDER BY c.code`,
      ...(user.role === 'student' ? [user.id] : []),
    )
    .map((c) => ({
      ...c,
      student_ids:
        user.role === 'admin'
          ? db.all('SELECT user_id FROM enrollments WHERE class_id=?', c.id).map((e) => e.user_id)
          : undefined,
      student_count: db.get('SELECT count(*) n FROM enrollments WHERE class_id=?', c.id).n,
      sessions: db
        .all(
          `SELECT * FROM course_sessions WHERE class_id=? ORDER BY CASE status WHEN 'open' THEN 0 WHEN 'planned' THEN 1 ELSE 2 END,date DESC,starts_at`,
          c.id,
        )
        .map((s) => {
          if (user.role === 'admin') {
            const rows = roster(db, s);
            return { ...s, total: rows.length, present: rows.filter((r) => r.present).length };
          }
          const mark = db.get(
            'SELECT present,marked_at,source FROM attendance WHERE session_id=? AND user_id=?',
            s.id,
            user.id,
          );
          return {
            ...s,
            present: mark?.present || 0,
            marked_at: mark?.marked_at || null,
            source: mark?.source || null,
          };
        }),
    }));
}
export function assertStudentAccess(db: Store, s: any, userId: string) {
  if (!db.get('SELECT 1 FROM enrollments WHERE class_id=? AND user_id=?', s.class_id, userId))
    fail(403, 'Bạn chưa được phân vào lớp này.');
  if (
    s.status !== 'planned' &&
    !db.get('SELECT 1 FROM session_roster WHERE session_id=? AND user_id=?', s.id, userId)
  )
    fail(403, 'Bạn không thuộc danh sách tham dự đã chốt của buổi này.');
}
export function setSessionStatus(db: Store, sessionId: string, status: string) {
  return db.transaction(() => {
    const s = session(db, sessionId);
    if (status === 'open' && s.status === 'planned') {
      db.run(
        'INSERT INTO session_roster SELECT ?,user_id FROM enrollments WHERE class_id=?',
        s.id,
        s.class_id,
      );
      db.run("UPDATE course_sessions SET status='open',opened_at=? WHERE id=?", now(), s.id);
    } else if (status === 'closed' && s.status === 'open')
      db.run("UPDATE course_sessions SET status='closed',closed_at=? WHERE id=?", now(), s.id);
    else fail(409, 'Không thể chuyển trạng thái buổi học này. Buổi đã đóng không được mở lại.');
    return session(db, sessionId);
  });
}
export function markAttendance(db: Store, sessionId: string, userId: string) {
  return db.transaction(() => {
    const s = session(db, sessionId);
    assertStudentAccess(db, s, userId);
    if (s.status !== 'open') fail(409, 'Buổi học chưa mở hoặc đã đóng điểm danh.');
    const existing = db.get(
      'SELECT * FROM attendance WHERE session_id=? AND user_id=?',
      s.id,
      userId,
    );
    if (existing?.present) return existing;
    // A manual reset does not permit a student to overwrite the administrator's decision.
    if (existing?.source === 'admin')
      fail(409, 'Kết quả đã được quản trị viên chỉnh sửa. Vui lòng liên hệ quản trị viên.');
    db.run(
      "INSERT INTO attendance(session_id,user_id,present,marked_at,source) VALUES (?,?,1,?,'student')",
      s.id,
      userId,
      now(),
    );
    return db.get('SELECT * FROM attendance WHERE session_id=? AND user_id=?', s.id, userId);
  });
}
export function editAttendance(
  db: Store,
  sessionId: string,
  userId: string,
  present: boolean,
  actorId: string,
) {
  return db.transaction(() => {
    const s = session(db, sessionId);
    if (s.status === 'planned') fail(409, 'Hãy mở buổi học trước khi chỉnh sửa kết quả.');
    if (!db.get('SELECT 1 FROM session_roster WHERE session_id=? AND user_id=?', s.id, userId))
      fail(404, 'Sinh viên không thuộc danh sách tham dự buổi này.');
    const old =
      db.get('SELECT present FROM attendance WHERE session_id=? AND user_id=?', s.id, userId)
        ?.present || 0;
    db.run(
      `INSERT INTO attendance VALUES (?,?,?,?, 'admin') ON CONFLICT(session_id,user_id) DO UPDATE SET present=excluded.present,marked_at=excluded.marked_at,source='admin'`,
      s.id,
      userId,
      Number(present),
      present ? now() : null,
    );
    db.run(
      'INSERT INTO attendance_audit VALUES (?,?,?,?,?,?,?)',
      id(),
      s.id,
      userId,
      actorId,
      old,
      Number(present),
      now(),
    );
  });
}
export function deleteUser(db: Store, userId: string) {
  db.transaction(() => {
    const user = db.get('SELECT id,role FROM users WHERE id=? AND deleted_at IS NULL', userId);
    if (!user) fail(404, 'Không tìm thấy người dùng hoặc người dùng đã được xóa.');
    if (user.role !== 'student') fail(403, 'Không thể xóa tài khoản quản trị viên.');
    if (db.get('SELECT id FROM loans WHERE user_id=? AND returned_on IS NULL', userId))
      fail(409, 'Không thể xóa người dùng khi còn sách chưa trả. Vui lòng nhận trả sách trước.');
    db.run('UPDATE users SET active=0,deleted_at=? WHERE id=?', now(), userId);
    db.run('DELETE FROM auth_sessions WHERE user_id=?', userId);
    db.run('DELETE FROM enrollments WHERE user_id=?', userId);
    // Frozen session rosters, attendance, audit and loans remain intact.
  });
}
export function deleteBook(db: Store, bookId: string) {
  db.transaction(() => {
    if (!db.get('SELECT id FROM books WHERE id=? AND deleted_at IS NULL', bookId))
      fail(404, 'Không tìm thấy sách hoặc sách đã được xóa.');
    if (
      db.get(
        `SELECT l.id FROM loans l JOIN book_copies c ON c.id=l.copy_id
      WHERE c.book_id=? AND l.returned_on IS NULL`,
        bookId,
      )
    )
      fail(
        409,
        'Không thể xóa sách khi còn bản đang được mượn. Vui lòng nhận trả tất cả bản sách trước.',
      );
    db.run('UPDATE books SET deleted_at=? WHERE id=?', now(), bookId);
    db.run('UPDATE book_copies SET retired=1 WHERE book_id=?', bookId);
  });
}
export function saveBook(db: Store, bookId: string | null, data: any) {
  return db.transaction(() => {
    const key = bookId || id();
    if (bookId && !db.get('SELECT id FROM books WHERE id=? AND deleted_at IS NULL', key))
      fail(404, 'Không tìm thấy sách.');
    const values = [
      data.code,
      data.title,
      data.author,
      data.publisher,
      data.category,
      data.cover,
      data.description,
    ];
    if (bookId)
      db.run(
        'UPDATE books SET code=?,title=?,author=?,publisher=?,category=?,cover=?,description=? WHERE id=?',
        ...values,
        key,
      );
    else
      db.run(
        'INSERT INTO books(id,code,title,author,publisher,category,cover,description) VALUES (?,?,?,?,?,?,?,?)',
        key,
        ...values,
      );
    const copies = db.all(
      'SELECT * FROM book_copies WHERE book_id=? AND retired=0 ORDER BY code',
      key,
    );
    const free = copies.filter(
      (c) => !db.get('SELECT id FROM loans WHERE copy_id=? AND returned_on IS NULL', c.id),
    );
    const remove = copies.length - data.total;
    if (remove > free.length) fail(409, 'Tổng số bản không thể nhỏ hơn số bản đang được mượn.');
    if (remove > 0)
      for (const c of free.slice(0, remove))
        db.run('UPDATE book_copies SET retired=1 WHERE id=?', c.id);
    for (let i = copies.length; i < data.total; i++)
      db.run(
        'INSERT INTO book_copies(id,book_id,code) VALUES (?,?,?)',
        id(),
        key,
        `${data.code}-${id().slice(0, 8)}`,
      );
    return books(db).find((b) => b.id === key);
  });
}
export function createLoan(db: Store, data: any) {
  return db.transaction(() => {
    if (
      !db.get(
        "SELECT id FROM users WHERE id=? AND role='student' AND active=1 AND deleted_at IS NULL",
        data.user_id,
      )
    )
      fail(400, 'Người mượn không phải sinh viên đang hoạt động.');
    if (
      !db.get(
        `SELECT c.id FROM book_copies c JOIN books b ON b.id=c.book_id
      WHERE c.id=? AND c.retired=0 AND b.deleted_at IS NULL`,
        data.copy_id,
      )
    )
      fail(404, 'Bản sách không khả dụng.');
    if (db.get('SELECT id FROM loans WHERE copy_id=? AND returned_on IS NULL', data.copy_id))
      fail(409, 'Bản sách đang được mượn. Vui lòng chọn bản khác.');
    if (data.due_on < data.borrowed_on || data.borrowed_on > today())
      fail(400, 'Ngày mượn/hạn trả không hợp lệ.');
    const key = id();
    const code = 'PM' + String(db.get('SELECT count(*) n FROM loans').n + 1).padStart(3, '0');
    db.run(
      'INSERT INTO loans VALUES (?,?,?,?,?,?,NULL)',
      key,
      code,
      data.user_id,
      data.copy_id,
      data.borrowed_on,
      data.due_on,
    );
    return key;
  });
}
export function returnLoan(db: Store, loanId: string) {
  db.transaction(() => {
    const l =
      db.get('SELECT * FROM loans WHERE id=?', loanId) || fail(404, 'Không tìm thấy phiếu mượn.');
    if (l.returned_on) fail(409, 'Phiếu đã được nhận trả.');
    db.run('UPDATE loans SET returned_on=? WHERE id=?', today(), loanId);
    db.run(
      "UPDATE renewal_requests SET status='rejected',decided_at=?,note='Sách đã được nhận trả tại thư viện.' WHERE loan_id=? AND status='pending'",
      now(),
      loanId,
    );
  });
}
export function requestRenewal(db: Store, loanId: string, userId: string) {
  return db.transaction(() => {
    const l =
      db.get('SELECT * FROM loans WHERE id=? AND user_id=?', loanId, userId) ||
      fail(404, 'Không tìm thấy lượt mượn của bạn.');
    if (l.returned_on) fail(409, 'Sách đã trả không thể gia hạn.');
    if (db.get("SELECT id FROM renewal_requests WHERE loan_id=? AND status='pending'", loanId))
      fail(409, 'Lượt mượn đã có yêu cầu gia hạn đang chờ duyệt.');
    const key = id();
    db.run(
      'INSERT INTO renewal_requests(id,loan_id,created_at) VALUES (?,?,?)',
      key,
      loanId,
      now(),
    );
    return key;
  });
}
export function decideRenewal(
  db: Store,
  key: string,
  status: string,
  due: string | undefined,
  note: string,
  actorId: string,
) {
  db.transaction(() => {
    const r =
      db.get(
        'SELECT r.*,l.due_on,l.returned_on FROM renewal_requests r JOIN loans l ON l.id=r.loan_id WHERE r.id=?',
        key,
      ) || fail(404, 'Không tìm thấy yêu cầu.');
    if (r.status !== 'pending' || r.returned_on)
      fail(409, 'Yêu cầu đã được xử lý hoặc sách đã trả.');
    if (status === 'approved') {
      if (!due || due <= r.due_on || due < today())
        fail(400, 'Hạn trả mới phải sau hạn cũ và không trước hôm nay.');
      db.run('UPDATE loans SET due_on=? WHERE id=?', due!, r.loan_id);
    }
    db.run(
      'UPDATE renewal_requests SET status=?,decided_at=?,decided_by=?,new_due_on=?,note=? WHERE id=?',
      status,
      now(),
      actorId,
      status === 'approved' ? due! : null,
      note,
      key,
    );
  });
}
