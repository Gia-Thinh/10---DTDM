import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  CircleAlert,
  Eye,
  GraduationCap,
  LibraryBig,
  Pencil,
  Plus,
  UserPlus,
  Users,
} from 'lucide-react';
import { api, date, matches } from '../api';
import {
  Badge,
  Empty,
  EntityForm,
  Modal,
  Notice,
  PageHeading,
  QueryState,
  Search,
  Stat,
  Table,
  useAction,
  useData,
  type FieldDef,
} from '../common';

export function Dashboard() {
  const q = useData('/dashboard');
  const d = q.data;
  return (
    <>
      <PageHeading
        title="Tổng quan hệ thống"
        description="Theo dõi thư viện và hoạt động điểm danh"
        showDate
      />
      <QueryState query={q}>
        {d && (
          <>
            <div className="stats four">
              <Stat
                icon={BookOpen}
                label="Tổng đầu sách"
                value={d.books}
                detail={`${d.copies} bản sách`}
              />
              <Stat icon={Users} label="Người dùng" value={d.users} />
              <Stat icon={LibraryBig} label="Sách đang mượn" value={d.active} />
              <Stat icon={CircleAlert} label="Sách quá hạn" value={d.overdue} tone="red" />
            </div>
            <div className="dashboard-grid">
              <section className="panel chart-panel">
                <h2>Lượt mượn trong tuần</h2>
                <p className="muted">7 ngày gần nhất · Cập nhật từ phiếu mượn</p>
                <div className="bar-chart">
                  <div className="chart-y">
                    <span>{Math.max(4, ...d.weekly.map((w: any) => w.count))}</span>
                    <span>0</span>
                  </div>
                  <div className="bars">
                    {d.weekly.map((w: any) => (
                      <div className="bar-col" key={w.date}>
                        <div className="bar-track">
                          <span className="bar-value">{w.count}</span>
                          <div
                            className="bar"
                            style={{
                              height: `${(w.count / Math.max(4, ...d.weekly.map((x: any) => x.count))) * 100}%`,
                              minHeight: w.count ? 5 : 0,
                            }}
                          />
                        </div>
                        <span>
                          {new Intl.DateTimeFormat('vi-VN', { weekday: 'short' }).format(
                            new Date(w.date + 'T12:00:00Z'),
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </section>
              <section className="panel open-session">
                <h2>Điểm danh đang mở</h2>
                {d.open.length ? (
                  d.open.slice(0, 2).map((s: any) => (
                    <div key={s.id}>
                      <div className="session-summary">
                        <span className="icon-box">
                          <GraduationCap />
                        </span>
                        <div>
                          <h3>
                            {s.class_code} — {s.class_name}
                          </h3>
                          <p>
                            {s.label} — {date(s.date)}
                          </p>
                          <p>
                            {s.starts_at}–{s.ends_at}
                          </p>
                        </div>
                        <Badge state="open" />
                      </div>
                      <div className="progress-label">
                        <strong>
                          {s.present}/{s.total} sinh viên
                        </strong>
                        <span>{s.total ? Math.round((s.present / s.total) * 100) : 0}%</span>
                      </div>
                      <div className="progress-track">
                        <div style={{ width: `${s.total ? (s.present / s.total) * 100 : 0}%` }} />
                      </div>
                      <p className="muted">
                        Chưa điểm danh: <b className="text-amber">{s.total - s.present}</b>
                      </p>
                      <div className="align-right">
                        <Link className="btn small" to={`/admin/attendance/classes/${s.class_id}`}>
                          Xem chi tiết
                        </Link>
                      </div>
                    </div>
                  ))
                ) : (
                  <Empty text="Chưa có buổi đang mở." hint="Mở một buổi học trong mục Điểm danh." />
                )}
              </section>
            </div>
            <section className="panel">
              <div className="section-heading">
                <h2>Hoạt động mượn gần đây</h2>
                <Link to="/admin/loans">Xem tất cả →</Link>
              </div>
              <Table
                rows={d.recent}
                size={5}
                columns={[
                  { label: 'Mã phiếu', render: (r) => <b>{r.code}</b> },
                  { label: 'Người mượn', render: (r) => r.user_name },
                  { label: 'Tên sách', render: (r) => r.title },
                  { label: 'Ngày mượn', render: (r) => date(r.borrowed_on) },
                  { label: 'Hạn trả', render: (r) => date(r.due_on) },
                  { label: 'Trạng thái', render: (r) => <Badge state={r.state} /> },
                ]}
              />
            </section>
          </>
        )}
      </QueryState>
    </>
  );
}
const userFields: FieldDef[] = [
  { name: 'name', label: 'Họ và tên', required: true },
  { name: 'student_code', label: 'Mã sinh viên', required: true },
  { name: 'email', label: 'Email', type: 'email', required: true },
  { name: 'phone', label: 'Số điện thoại', type: 'tel', required: true },
  { name: 'birth_date', label: 'Ngày sinh', type: 'date' },
  { name: 'address', label: 'Địa chỉ' },
];
function UserForm({ user, onClose }: { user: any; onClose: () => void }) {
  return (
    <EntityForm
      title={user?.id ? 'Chỉnh sửa người dùng' : 'Thêm người dùng'}
      fields={[
        ...userFields,
        ...(user?.id
          ? [
              {
                name: 'active',
                label: 'Trạng thái tài khoản',
                options: [
                  { value: 'true', label: 'Đang hoạt động' },
                  { value: 'false', label: 'Tạm khóa' },
                ],
              },
            ]
          : [{ name: 'password', label: 'Mật khẩu ban đầu', type: 'password', required: true }]),
      ]}
      initial={
        user?.id
          ? { ...user, active: String(Boolean(user.active)) }
          : {
              name: '',
              student_code: '',
              email: '',
              phone: '',
              birth_date: '',
              address: '',
              password: '',
            }
      }
      onClose={onClose}
      deletion={
        user?.id
          ? {
              label: 'Xóa người dùng',
              description: `Xóa “${user.name}” (${user.student_code}) khỏi danh sách người dùng? Tài khoản sẽ không thể đăng nhập và được gỡ khỏi các lớp hiện tại.`,
              onConfirm: () => api('/users/' + user.id, 'DELETE'),
            }
          : undefined
      }
      onSave={(d) =>
        api(user?.id ? '/users/' + user.id : '/users', user?.id ? 'PATCH' : 'POST', {
          ...d,
          active: d.active === 'true',
        })
      }
    />
  );
}
function EnrollmentModal({
  classItem,
  people,
  onClose,
}: {
  classItem: any;
  people: any[];
  onClose: () => void;
}) {
  const [chosen, setChosen] = useState<string[]>(classItem.student_ids || []);
  const [search, setSearch] = useState('');
  const action = useAction();
  return (
    <Modal title={`Sinh viên lớp ${classItem.code}`} onClose={onClose} wide>
      <p className="muted">
        {classItem.name} · Đã chọn {chosen.length} sinh viên
      </p>
      <Search value={search} onChange={setSearch} placeholder="Tìm họ tên hoặc mã sinh viên" />
      <div className="check-list">
        {people
          .filter((u) => matches(u.name + ' ' + u.student_code, search))
          .map((u) => (
            <label key={u.id}>
              <input
                type="checkbox"
                checked={chosen.includes(u.id)}
                onChange={(e) =>
                  setChosen(
                    e.target.checked ? [...chosen, u.id] : chosen.filter((id) => id !== u.id),
                  )
                }
              />
              <img src={u.avatar} alt="" />
              <span>
                <b>{u.name}</b>
                <small>{u.student_code}</small>
              </span>
            </label>
          ))}
      </div>
      <Notice>
        Thay đổi áp dụng cho các buổi chưa mở. Danh sách của buổi đã mở được giữ nguyên.
      </Notice>
      <div className="form-actions">
        <button className="btn secondary" disabled={action.pending} onClick={onClose}>
          Hủy
        </button>
        <button
          className="btn"
          disabled={action.pending}
          onClick={async () => {
            if (
              await action.run(
                () => api(`/classes/${classItem.id}/enrollments`, 'PUT', { user_ids: chosen }),
                'Đã cập nhật danh sách lớp.',
              )
            )
              onClose();
          }}
        >
          Lưu danh sách
        </button>
      </div>
    </Modal>
  );
}
function AssignModal({
  user,
  classes,
  onClose,
}: {
  user: any;
  classes: any[];
  onClose: () => void;
}) {
  const [chosen, setChosen] = useState<string[]>(
    classes.filter((c) => c.student_ids.includes(user.id)).map((c) => c.id),
  );
  const action = useAction();
  return (
    <Modal title={'Phân lớp — ' + user.name} onClose={onClose}>
      <div className="check-list">
        {classes.map((c) => (
          <label key={c.id}>
            <input
              type="checkbox"
              checked={chosen.includes(c.id)}
              onChange={(e) =>
                setChosen(e.target.checked ? [...chosen, c.id] : chosen.filter((id) => id !== c.id))
              }
            />
            <span>
              <b>
                {c.code} — {c.name}
              </b>
              <small>{c.student_count} sinh viên</small>
            </span>
          </label>
        ))}
      </div>
      {!classes.length && <Empty text="Chưa có lớp học." />}
      <Notice>Buổi đã mở giữ nguyên danh sách tham dự để bảo toàn lịch sử.</Notice>
      <div className="form-actions">
        <button className="btn secondary" onClick={onClose}>
          Hủy
        </button>
        <button
          className="btn"
          disabled={action.pending}
          onClick={async () => {
            if (
              await action.run(async () => {
                for (const c of classes) {
                  if (chosen.includes(c.id) !== c.student_ids.includes(user.id)) {
                    const list = c.student_ids.filter((id: string) => id !== user.id);
                    if (chosen.includes(c.id)) list.push(user.id);
                    await api(`/classes/${c.id}/enrollments`, 'PUT', { user_ids: list });
                  }
                }
              }, 'Đã cập nhật phân lớp.')
            )
              onClose();
          }}
        >
          Lưu phân lớp
        </button>
      </div>
    </Modal>
  );
}
export function UsersPage() {
  const uq = useData('/users'),
    cq = useData('/classes');
  const people = uq.data || [],
    classes = cq.data || [];
  const [search, setSearch] = useState(''),
    [classId, setClassId] = useState('');
  const [userEdit, setUserEdit] = useState<any>(null),
    [classEdit, setClassEdit] = useState<any>(null),
    [enroll, setEnroll] = useState<any>(null),
    [assign, setAssign] = useState<any>(null),
    [view, setView] = useState<any>(null);
  const rows = people.filter(
    (u: any) =>
      matches([u.name, u.student_code, u.email, u.phone].join(' '), search) &&
      (!classId || u.classes.some((c: any) => c.id === classId)),
  );
  return (
    <>
      <PageHeading
        title="Người dùng"
        description="Quản lý tài khoản, lớp học và phân lớp cho sinh viên"
      >
        <button className="btn" onClick={() => setUserEdit({})}>
          <Plus size={17} />
          Thêm người dùng
        </button>
      </PageHeading>
      <QueryState query={uq}>
        <QueryState query={cq}>
          <div className="compact-stat panel">
            <Users />
            <span>
              Tổng số người dùng: <strong>{people.length}</strong>
            </span>
            <span className="muted">
              Sinh viên có thể tự đăng ký tài khoản; admin có thể thêm và chỉnh sửa người dùng.
            </span>
          </div>
          <section className="panel">
            <div className="section-heading">
              <h2>Quản lý lớp</h2>
              <button className="btn small" onClick={() => setClassEdit({})}>
                <Plus size={15} />
                Tạo lớp
              </button>
            </div>
            {classes.length ? (
              <div className="class-grid">
                {classes.map((c: any) => (
                  <article className="class-mini" key={c.id}>
                    <span className="icon-box">
                      <GraduationCap size={24} />
                    </span>
                    <div>
                      <h3>{c.code}</h3>
                      <p>{c.name}</p>
                      <small>{c.student_count} sinh viên</small>
                    </div>
                    <button
                      className="icon-button edit-class"
                      aria-label={'Chỉnh sửa lớp ' + c.code}
                      onClick={() => setClassEdit(c)}
                    >
                      <Pencil size={15} />
                    </button>
                    <button className="btn small tint full" onClick={() => setEnroll(c)}>
                      <UserPlus size={14} />
                      Thêm sinh viên
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <Empty text="Chưa có lớp học." />
            )}
          </section>
          <section className="panel">
            <h2>Danh sách người dùng</h2>
            <div className="filters">
              <Search
                value={search}
                onChange={setSearch}
                placeholder="Tìm theo tên, số điện thoại, email hoặc mã sinh viên"
              />
              <select
                aria-label="Lọc theo lớp"
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
              >
                <option value="">Tất cả lớp</option>
                {classes.map((c: any) => (
                  <option key={c.id} value={c.id}>
                    {c.code}
                  </option>
                ))}
              </select>
            </div>
            <Table
              rows={rows}
              columns={[
                { label: 'Mã sinh viên', render: (u) => u.student_code },
                {
                  label: 'Họ và tên',
                  render: (u) => (
                    <span className="user-cell">
                      <img src={u.avatar} alt="" />
                      <b>{u.name}</b>
                    </span>
                  ),
                },
                {
                  label: 'Liên hệ',
                  render: (u) => (
                    <div className="two-lines">
                      <span>{u.phone}</span>
                      <small>{u.email}</small>
                    </div>
                  ),
                },
                {
                  label: 'Lớp đang học',
                  render: (u) => (
                    <div className="tags">
                      {u.classes.length ? (
                        u.classes.map((c: any) => (
                          <span key={c.id} className="tag">
                            {c.code}
                          </span>
                        ))
                      ) : (
                        <span className="muted">Chưa phân lớp</span>
                      )}
                    </div>
                  ),
                },
                { label: 'Đã mượn', render: (u) => u.total_loans },
                {
                  label: 'Đang mượn',
                  render: (u) => <b className="text-blue">{u.active_loans || 0}</b>,
                },
                {
                  label: 'Thao tác',
                  render: (u) => (
                    <div className="row-actions">
                      <button
                        className="icon-button"
                        aria-label={'Xem ' + u.name}
                        onClick={() => setView(u)}
                      >
                        <Eye size={15} />
                      </button>
                      <button
                        className="icon-button"
                        aria-label={'Chỉnh sửa ' + u.name}
                        onClick={() => setUserEdit(u)}
                      >
                        <Pencil size={15} />
                      </button>
                      <button className="btn small tint" onClick={() => setAssign(u)}>
                        <UserPlus size={13} />
                        Phân lớp
                      </button>
                    </div>
                  ),
                },
              ]}
            />
          </section>
        </QueryState>
      </QueryState>
      {userEdit && <UserForm user={userEdit} onClose={() => setUserEdit(null)} />}{' '}
      {classEdit && (
        <EntityForm
          title={classEdit.id ? 'Chỉnh sửa lớp' : 'Tạo lớp học'}
          fields={[
            { name: 'code', label: 'Mã lớp', required: true },
            { name: 'name', label: 'Tên học phần', required: true },
          ]}
          initial={{ code: '', name: '', ...classEdit }}
          onClose={() => setClassEdit(null)}
          onSave={(d) =>
            api(
              classEdit.id ? '/classes/' + classEdit.id : '/classes',
              classEdit.id ? 'PATCH' : 'POST',
              d,
            )
          }
        />
      )}{' '}
      {enroll && (
        <EnrollmentModal classItem={enroll} people={people} onClose={() => setEnroll(null)} />
      )}{' '}
      {assign && <AssignModal user={assign} classes={classes} onClose={() => setAssign(null)} />}{' '}
      {view && (
        <Modal title="Thông tin người dùng" onClose={() => setView(null)}>
          <div className="identity">
            <img src={view.avatar} alt="" />
            <h2>{view.name}</h2>
            <Badge state={view.active ? 'present' : 'closed'}>
              {view.active ? 'Đang hoạt động' : 'Tạm khóa'}
            </Badge>
          </div>
          <dl className="detail-list">
            {[
              ['Mã sinh viên', view.student_code],
              ['Mã bạn đọc', view.reader_code],
              ['Email', view.email],
              ['Điện thoại', view.phone],
              ['Ngày sinh', date(view.birth_date)],
              ['Địa chỉ', view.address || '—'],
              ['Lớp đang học', view.classes.map((c: any) => c.code).join(', ') || 'Chưa phân lớp'],
              ['Tổng lượt mượn', view.total_loans],
              ['Đang mượn', view.active_loans || 0],
            ].map(([l, v]) => (
              <div key={l}>
                <dt>{l}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <div className="form-actions">
            <button
              className="btn"
              onClick={() => {
                setView(null);
                setUserEdit(view);
              }}
            >
              Chỉnh sửa
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
