import type { Store } from '../apps/api/database.js';
import { addDays, hashPassword, now, today } from '../apps/api/domain.js';

export function seed(store: Store) {
  if (store.get('SELECT name FROM seed_runs WHERE name=?', 'demo-v1')) return false;
  store.transaction(() => {
    const hash = hashPassword('SmartEdu@123');
    const people = [
      'Nguyễn Minh Anh',
      'Trần Hoàng Nam',
      'Lê Thu Hà',
      'Phạm Gia Huy',
      'Võ Ngọc Mai',
      'Đặng Minh Khoa',
      'Bùi Thanh Trúc',
      'Đỗ Quang Huy',
      'Nguyễn Hải Yến',
      'Trần Đức Anh',
      'Lê Bảo Ngọc',
      'Phạm Tuấn Kiệt',
    ];
    const emails = [
      'minhanh',
      'hoangnam',
      'thuha',
      'giahuy',
      'ngocmai',
      'minhkhoa',
      'thanhtruc',
      'quanghuy',
      'haiyen',
      'ducanh',
      'baongoc',
      'tuankiet',
    ];
    store.run(
      'INSERT INTO users(id,role,name,reader_code,email,phone,password_hash,created_at) VALUES (?,?,?,?,?,?,?,?)',
      'admin',
      'admin',
      'Quản trị viên',
      'ADMIN',
      'admin@smartedu.local',
      '0900000000',
      hash,
      now(),
    );
    people.forEach((name, i) =>
      store.run(
        `INSERT INTO users(id,role,name,student_code,reader_code,email,phone,password_hash,birth_date,address,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
        `student-${i + 1}`,
        'student',
        name,
        `225112${String(i + 1).padStart(4, '0')}`,
        `ND${String(i + 1).padStart(3, '0')}`,
        `${emails[i]}@example.com`,
        `090${String(i + 1).padStart(7, '0')}`,
        hash,
        '2004-08-15',
        'Thành phố Hồ Chí Minh',
        addDays(today(), -430) + 'T00:00:00.000Z',
      ),
    );
    ['Điện toán đám mây', 'Cơ sở dữ liệu', 'Mạng máy tính'].forEach((name, i) => {
      store.run('INSERT INTO classes VALUES (?,?,?)', `class-${i + 1}`, `CNTT0${i + 1}`, name);
      for (let s = 1; s <= [12, 10, 8][i]; s++)
        store.run('INSERT INTO enrollments VALUES (?,?)', `class-${i + 1}`, `student-${s}`);
      const status = ['open', 'planned', 'closed'][i];
      store.run(
        'INSERT INTO course_sessions(id,class_id,label,date,starts_at,ends_at,status,opened_at,closed_at) VALUES (?,?,?,?,?,?,?,?,?)',
        `session-${i + 1}`,
        `class-${i + 1}`,
        `Buổi 0${[3, 5, 4][i]}`,
        addDays(today(), [0, 1, -1][i]),
        ['08:00', '10:00', '13:00'][i],
        ['10:00', '12:00', '15:00'][i],
        status,
        status === 'planned' ? null : now(),
        status === 'closed' ? now() : null,
      );
      if (status !== 'planned') {
        store.run(
          'INSERT INTO session_roster SELECT ?,user_id FROM enrollments WHERE class_id=?',
          `session-${i + 1}`,
          `class-${i + 1}`,
        );
        for (let s = i === 0 ? 2 : 1; s <= (i === 0 ? 9 : 6); s++)
          store.run(
            'INSERT INTO attendance VALUES (?,?,?,?,?)',
            `session-${i + 1}`,
            `student-${s}`,
            1,
            addDays(today(), i === 0 ? 0 : -1) + `T0${i === 0 ? 1 : 6}:0${s}:00.000Z`,
            'seed',
          );
      }
    });
    const books = [
      ['Dế Mèn phiêu lưu ký', 'Tô Hoài', 'Kim Đồng', 'Văn học Việt Nam, Thiếu nhi', 'de-men', 12],
      [
        'Tôi thấy hoa vàng trên cỏ xanh',
        'Nguyễn Nhật Ánh',
        'Trẻ',
        'Văn học Việt Nam, Tiểu thuyết',
        'hoa-vang',
        18,
      ],
      ['Lão Hạc', 'Nam Cao', 'Văn học', 'Văn học Việt Nam, Truyện ngắn', 'lao-hac', 20],
      [
        'Đất rừng phương Nam',
        'Đoàn Giỏi',
        'Kim Đồng',
        'Văn học Việt Nam, Thiếu nhi',
        'dat-rung',
        8,
      ],
      ['Số đỏ', 'Vũ Trọng Phụng', 'Văn học', 'Văn học Việt Nam, Tiểu thuyết', 'so-do', 5],
      ['Tắt đèn', 'Ngô Tất Tố', 'Văn học', 'Văn học Việt Nam, Tiểu thuyết', 'tat-den', 1],
      [
        'Hoàng tử bé',
        'Antoine de Saint-Exupéry',
        'Kim Đồng',
        'Văn học nước ngoài, Thiếu nhi',
        'hoang-tu-be',
        7,
      ],
      [
        'Cho tôi xin một vé đi tuổi thơ',
        'Nguyễn Nhật Ánh',
        'Trẻ',
        'Văn học Việt Nam, Thiếu nhi',
        'tuoi-tho',
        8,
      ],
    ];
    books.forEach((b, i) => {
      store.run(
        'INSERT INTO books(id,code,title,author,publisher,category,cover,description) VALUES (?,?,?,?,?,?,?,?)',
        `book-${i + 1}`,
        `S${String(i + 1).padStart(3, '0')}`,
        String(b[0]),
        String(b[1]),
        String(b[2]),
        String(b[3]),
        `/assets/${b[4]}.svg`,
        `Khám phá tác phẩm ${b[0]} của ${b[1]} tại thư viện SmartEdu.`,
      );
      for (let j = 1; j <= Number(b[5]); j++)
        store.run(
          'INSERT INTO book_copies(id,book_id,code) VALUES (?,?,?)',
          `copy-${i + 1}-${j}`,
          `book-${i + 1}`,
          `S${String(i + 1).padStart(3, '0')}-${String(j).padStart(3, '0')}`,
        );
    });
    const loans = [
      [1, 1, 1, -5, 10, null],
      [2, 3, 1, -10, 5, null],
      [1, 2, 1, -12, 3, null],
      [4, 4, 1, -14, 1, null],
      [1, 5, 1, -20, -5, null],
      [6, 6, 1, -18, -3, null],
      [1, 3, 2, -45, -30, -32],
      [1, 4, 2, -60, -46, -46],
      [1, 7, 1, -80, -66, -68],
      [2, 1, 2, -2, 12, null],
      [3, 2, 2, -3, 11, null],
      [4, 1, 3, -4, 10, null],
    ];
    loans.forEach((l, i) =>
      store.run(
        'INSERT INTO loans VALUES (?,?,?,?,?,?,?)',
        `loan-${i + 1}`,
        `PM${String(i + 1).padStart(3, '0')}`,
        `student-${l[0]}`,
        `copy-${l[1]}-${l[2]}`,
        addDays(today(), Number(l[3])),
        addDays(today(), Number(l[4])),
        l[5] === null ? null : addDays(today(), Number(l[5])),
      ),
    );
    store.run(
      'INSERT INTO renewal_requests(id,loan_id,created_at) VALUES (?,?,?)',
      'renewal-1',
      'loan-3',
      now(),
    );
    store.run('INSERT INTO seed_runs VALUES (?,?)', 'demo-v1', now());
  });
  return true;
}
