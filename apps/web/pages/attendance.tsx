import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CalendarCheck,
  CalendarDays,
  Check,
  CheckSquare,
  Clock3,
  GraduationCap,
  Pencil,
  Plus,
  Users,
} from 'lucide-react';
import { api, date, matches, time, today } from '../api';
import {
  Action,
  Badge,
  Empty,
  EntityForm,
  Notice,
  PageHeading,
  QueryState,
  Search,
  Stat,
  Table,
  useData,
} from '../common';
import { useMe } from '../main';

export function AttendancePage({ admin = false }: { admin?: boolean }) {
  const q = useData('/classes');
  const [search, setSearch] = useState(''),
    [status, setStatus] = useState('');
  const [selected, setSelected] = useState<Record<string, string>>({});
  const classes = (q.data || [])
    .map((c: any) => ({
      ...c,
      current: c.sessions.find((s: any) => s.id === selected[c.id]) || c.sessions[0],
    }))
    .filter(
      (c: any) =>
        matches(c.name + ' ' + c.code, search) && (!status || c.current?.status === status),
    );
  return (
    <>
      <PageHeading
        title={admin ? 'Điểm danh lớp học' : 'Điểm danh'}
        description={
          admin
            ? 'Chọn lớp để quản lý điểm danh theo từng buổi học'
            : 'Chọn lớp đang học để xem buổi học và điểm danh'
        }
      />
      <QueryState query={q}>
        <div className="compact-stat panel">
          <GraduationCap size={24} />
          {!admin && (
            <>
              <span className="date-chip">
                <CalendarDays size={15} />
                {date(today())}
              </span>
              <span className="divider" />
            </>
          )}
          <span>
            {admin ? 'Số lớp' : 'Lớp đang học'}: <strong>{q.data?.length || 0}</strong>
          </span>
        </div>
        {admin ? (
          <section className="panel">
            <h2>Danh sách lớp</h2>
            <div className="filters">
              <Search
                value={search}
                onChange={setSearch}
                placeholder="Tìm mã lớp hoặc tên học phần"
              />
              <select
                aria-label="Trạng thái buổi học"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="">Tất cả trạng thái buổi học</option>
                <option value="planned">Chưa mở</option>
                <option value="open">Đang mở</option>
                <option value="closed">Đã đóng</option>
              </select>
            </div>
            <Table
              rows={classes}
              columns={[
                { label: 'Mã lớp', render: (c) => <b>{c.code}</b> },
                {
                  label: 'Tên học phần',
                  render: (c) => (
                    <Link className="strong-link" to={`/admin/attendance/classes/${c.id}`}>
                      {c.name}
                    </Link>
                  ),
                },
                {
                  label: 'Buổi học',
                  render: (c) =>
                    c.current ? (
                      <div className="two-lines">
                        <b>{c.current.label}</b>
                        <span>{date(c.current.date)}</span>
                        <small>
                          {c.current.starts_at}–{c.current.ends_at}
                        </small>
                      </div>
                    ) : (
                      <span className="muted">Chưa có buổi</span>
                    ),
                },
                { label: 'Sĩ số', render: (c) => c.current?.total ?? c.student_count },
                {
                  label: 'Đã điểm danh',
                  render: (c) => <b className="text-blue">{c.current?.present || 0}</b>,
                },
                {
                  label: 'Chưa điểm danh',
                  render: (c) => (
                    <b className="text-amber">
                      {(c.current?.total ?? c.student_count) - (c.current?.present || 0)}
                    </b>
                  ),
                },
                {
                  label: 'Trạng thái buổi',
                  render: (c) => (c.current ? <Badge state={c.current.status} /> : <span>—</span>),
                },
                {
                  label: 'Thao tác',
                  render: (c) => (
                    <Link className="btn small tint" to={`/admin/attendance/classes/${c.id}`}>
                      Xem chi tiết
                    </Link>
                  ),
                },
              ]}
            />
            <Notice>Số liệu điểm danh được tính riêng theo từng buổi học.</Notice>
          </section>
        ) : (
          <>
            <div className="filters student-attendance-search">
              <Search
                value={search}
                onChange={setSearch}
                placeholder="Tìm mã lớp hoặc tên học phần"
              />
            </div>
            {!classes.length ? (
              <section className="panel">
                <Empty
                  text={search ? 'Không tìm thấy lớp phù hợp.' : 'Bạn chưa được phân vào lớp nào.'}
                  hint="Liên hệ quản trị viên để được thêm vào lớp học."
                />
              </section>
            ) : (
              <div className="student-class-list">
                {classes.map((c: any) => (
                  <article className="student-class-card" key={c.id}>
                    <span className="icon-box large">
                      <GraduationCap size={29} />
                    </span>
                    <div className="class-name">
                      <h2>{c.name}</h2>
                      <p>Mã lớp: {c.code}</p>
                    </div>
                    {c.current ? (
                      <>
                        <div className="class-session">
                          <p>
                            <CalendarDays size={16} />
                            {c.current.label} — {date(c.current.date)}
                          </p>
                          <p>
                            <Clock3 size={16} />
                            {c.current.starts_at}–{c.current.ends_at}
                          </p>
                          {c.sessions.length > 1 && (
                            <select
                              aria-label={'Chọn buổi lớp ' + c.code}
                              value={c.current.id}
                              onChange={(e) => setSelected({ ...selected, [c.id]: e.target.value })}
                            >
                              {c.sessions.map((s: any) => (
                                <option value={s.id} key={s.id}>
                                  {s.label} — {date(s.date)}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                        <div className="class-states">
                          <div>
                            <small>Trạng thái buổi</small>
                            <Badge state={c.current.status} />
                          </div>
                          <div>
                            <small>Trạng thái của bạn</small>
                            <Badge state={c.current.present ? 'present' : 'absent'}>
                              {c.current.present
                                ? `Đã điểm danh${c.current.marked_at ? ' lúc ' + time(c.current.marked_at) : ''}`
                                : 'Chưa điểm danh'}
                            </Badge>
                          </div>
                        </div>
                        <Link
                          className={
                            'btn small ' +
                            (c.current.status === 'open' && !c.current.present ? '' : 'secondary')
                          }
                          to={`/student/attendance/classes/${c.id}/sessions/${c.current.id}`}
                        >
                          {c.current.status === 'open' && !c.current.present
                            ? 'Vào điểm danh'
                            : 'Xem buổi học'}
                        </Link>
                      </>
                    ) : (
                      <p className="muted">Chưa có buổi học. Vui lòng quay lại sau.</p>
                    )}
                  </article>
                ))}
              </div>
            )}
            <Notice>Chỉ có thể điểm danh khi quản trị viên mở buổi học.</Notice>
          </>
        )}
      </QueryState>
    </>
  );
}
export function AttendanceDetail({ admin = false }: { admin?: boolean }) {
  const { classId, sessionId } = useParams();
  const cq = useData('/classes');
  const [chosen, setChosen] = useState('');
  const c = cq.data?.find((c: any) => c.id === classId);
  const sid = admin ? chosen || c?.sessions[0]?.id : sessionId;
  const q = useData('/sessions/' + (sid || 'none'), Boolean(sid));
  const me = useMe();
  const [newSession, setNewSession] = useState(false),
    [edit, setEdit] = useState<any>(null);
  const [search, setSearch] = useState(''),
    [filter, setFilter] = useState('');
  const s = q.data;
  const roster = s?.roster || [];
  const present = roster.filter((u: any) => u.present).length;
  return (
    <>
      <Link className="back-link" to={admin ? '/admin/attendance' : '/student/attendance'}>
        <ArrowLeft size={15} />
        {admin ? 'Danh sách lớp' : 'Các lớp của tôi'}
      </Link>
      <div className="breadcrumb">
        Điểm danh / {c?.code || 'Lớp học'} / {admin ? 'Chi tiết lớp' : s?.label || 'Buổi học'}
      </div>
      <PageHeading
        title={c?.name || s?.class_name || 'Chi tiết điểm danh'}
        description={`Mã lớp: ${c?.code || s?.class_code || '…'}${admin ? ` • Sĩ số hiện tại: ${c?.student_count || 0} sinh viên` : ''}`}
      >
        {admin && c && (
          <button className="btn" onClick={() => setNewSession(true)}>
            <Plus size={16} />
            Tạo buổi học
          </button>
        )}
      </PageHeading>
      <QueryState query={cq}>
        {cq.isSuccess && !c ? (
          <Empty text="Không tìm thấy lớp học của bạn." />
        ) : !sid ? (
          <section className="panel">
            <Empty
              text="Lớp chưa có buổi học."
              hint={
                admin
                  ? 'Tạo buổi học đầu tiên để bắt đầu điểm danh.'
                  : 'Quản trị viên sẽ tạo buổi học cho lớp.'
              }
            />
          </section>
        ) : (
          <QueryState query={q}>
            {s && s.class_id !== classId ? (
              <Empty text="Buổi học không thuộc lớp đã chọn." />
            ) : (
              s &&
              (admin ? (
                <>
                  <section className="panel session-controls">
                    <div>
                      <div className="session-selector">
                        <CalendarDays size={23} />
                        <b>Buổi học</b>
                        <select
                          aria-label="Chọn buổi học"
                          value={sid}
                          onChange={(e) => setChosen(e.target.value)}
                        >
                          {c?.sessions.map((item: any) => (
                            <option key={item.id} value={item.id}>
                              {item.label} — {date(item.date)}
                            </option>
                          ))}
                        </select>
                        <span>
                          <Clock3 size={15} />
                          {s.starts_at}–{s.ends_at}
                        </span>
                        <Badge state={s.status} />
                      </div>
                      <p className="muted">
                        {s.status === 'planned'
                          ? 'Mở điểm danh sẽ chốt danh sách sinh viên của buổi học.'
                          : s.status === 'open'
                            ? 'Sinh viên có thể tự điểm danh khi buổi đang mở.'
                            : 'Buổi đã đóng. Sinh viên không thể ghi nhận điểm danh mới.'}
                      </p>
                    </div>
                    {s.status !== 'closed' && (
                      <Action
                        label={s.status === 'open' ? 'Đóng điểm danh' : 'Mở điểm danh'}
                        tone={s.status === 'open' ? 'danger' : ''}
                        icon={s.status === 'open' ? CheckSquare : CalendarCheck}
                        confirm={
                          s.status === 'open'
                            ? 'Đóng điểm danh cho buổi học này? Sinh viên sẽ không thể điểm danh mới.'
                            : 'Mở buổi học và chốt danh sách sinh viên hiện được phân vào lớp?'
                        }
                        run={() =>
                          api(`/sessions/${s.id}/status`, 'PATCH', {
                            status: s.status === 'open' ? 'closed' : 'open',
                          })
                        }
                        message={s.status === 'open' ? 'Đã đóng điểm danh.' : 'Đã mở điểm danh.'}
                      />
                    )}
                  </section>
                  <div className="stats four compact">
                    <Stat icon={Users} label="Sĩ số buổi học" value={roster.length} />
                    <Stat icon={CheckSquare} label="Đã điểm danh" value={present} />
                    <Stat
                      icon={Clock3}
                      label="Chưa điểm danh"
                      value={roster.length - present}
                      tone="amber"
                    />
                    <Stat
                      icon={GraduationCap}
                      label="Tỷ lệ điểm danh"
                      value={`${roster.length ? Math.round((present / roster.length) * 100) : 0}%`}
                    />
                  </div>
                  <section className="panel">
                    <h2>Danh sách sinh viên</h2>
                    <div className="filters">
                      <Search
                        value={search}
                        onChange={setSearch}
                        placeholder="Tìm theo mã sinh viên hoặc họ tên"
                      />
                      <select
                        aria-label="Kết quả điểm danh"
                        value={filter}
                        onChange={(e) => setFilter(e.target.value)}
                      >
                        <option value="">Tất cả</option>
                        <option value="present">Đã điểm danh</option>
                        <option value="absent">Chưa điểm danh</option>
                      </select>
                    </div>
                    <p className="muted">
                      Kết quả của {s.label} — {date(s.date)}
                    </p>
                    <Table
                      size={8}
                      rows={roster.filter(
                        (u: any) =>
                          matches(u.name + ' ' + u.student_code, search) &&
                          (!filter || (filter === 'present' ? u.present : !u.present)),
                      )}
                      columns={[
                        {
                          label: 'STT',
                          render: (u) => roster.findIndex((r: any) => r.id === u.id) + 1,
                        },
                        { label: 'Mã sinh viên', render: (u) => u.student_code },
                        { label: 'Họ và tên', render: (u) => <b>{u.name}</b> },
                        {
                          label: 'Thời gian điểm danh',
                          render: (u) => (
                            <div className="two-lines">
                              <span>{time(u.marked_at)}</span>
                              {u.source === 'admin' && <small>Admin chỉnh sửa</small>}
                            </div>
                          ),
                        },
                        {
                          label: 'Trạng thái',
                          render: (u) => <Badge state={u.present ? 'present' : 'absent'} />,
                        },
                        {
                          label: 'Thao tác',
                          render: (u) => (
                            <button
                              className="btn small tint"
                              disabled={s.status === 'planned'}
                              onClick={() => setEdit(u)}
                            >
                              <Pencil size={13} />
                              Chỉnh sửa
                            </button>
                          ),
                        },
                      ]}
                    />
                    <Notice>
                      Quản trị viên có thể chỉnh sửa trạng thái điểm danh của từng sinh viên.
                    </Notice>
                  </section>
                </>
              ) : (
                <section className="attendance-card panel">
                  <h2>
                    <span className="icon-box">
                      <CalendarCheck size={28} />
                    </span>
                    Điểm danh buổi học
                  </h2>
                  <div className="attendance-information">
                    <div>
                      <p>
                        <CalendarDays size={18} />
                        <b>{s.label}</b>
                      </p>
                      <p>
                        <CalendarDays size={18} />
                        Ngày học: {date(s.date)}
                      </p>
                      <p>
                        <Clock3 size={18} />
                        Thời gian: {s.starts_at}–{s.ends_at}
                      </p>
                    </div>
                    <div>
                      <Badge state={s.status}>
                        {s.status === 'open'
                          ? 'Đang mở điểm danh'
                          : s.status === 'planned'
                            ? 'Chưa mở điểm danh'
                            : 'Đã đóng điểm danh'}
                      </Badge>
                      <p className="personal-status">
                        Trạng thái của bạn{' '}
                        <Badge state={s.attendance?.present ? 'present' : 'absent'} />
                      </p>
                    </div>
                  </div>
                  <div className="attendance-identity">
                    <span className="icon-box">
                      <Users />
                    </span>
                    <div>
                      <p>
                        Sinh viên: <b>{me.data?.name}</b>
                      </p>
                      <p>Mã sinh viên: {me.data?.student_code}</p>
                    </div>
                  </div>
                  <div className="attendance-action">
                    {s.attendance?.present ? (
                      <>
                        <div className="attendance-success">
                          <Check size={24} />
                          Đã điểm danh
                        </div>
                        <p>
                          {s.attendance.source === 'admin'
                            ? 'Kết quả được quản trị viên cập nhật'
                            : 'Đã ghi nhận tham gia'}{' '}
                          lúc {time(s.attendance.marked_at)}.
                        </p>
                      </>
                    ) : s.status === 'open' && s.attendance?.source !== 'admin' ? (
                      <>
                        <Action
                          label="Điểm danh"
                          tone=""
                          icon={Check}
                          run={() => api(`/sessions/${s.id}/attendance`, 'POST')}
                          message="Điểm danh thành công!"
                        />
                        <p>Bấm Điểm danh để ghi nhận tham gia buổi học này.</p>
                      </>
                    ) : (
                      <>
                        <button className="btn" disabled>
                          Điểm danh
                        </button>
                        <p>
                          {s.attendance?.source === 'admin'
                            ? 'Kết quả đã được quản trị viên chỉnh sửa. Vui lòng liên hệ quản trị viên nếu cần hỗ trợ.'
                            : s.status === 'planned'
                              ? 'Buổi học chưa mở điểm danh.'
                              : 'Buổi học đã đóng điểm danh.'}
                        </p>
                      </>
                    )}
                  </div>
                  <Notice>Mỗi sinh viên chỉ điểm danh một lần trong một buổi học.</Notice>
                </section>
              ))
            )}
          </QueryState>
        )}
      </QueryState>
      {newSession && (
        <EntityForm
          title={`Tạo buổi học — ${c.code}`}
          fields={[
            { name: 'label', label: 'Tên buổi học', required: true },
            { name: 'date', label: 'Ngày học', type: 'date', required: true },
            { name: 'starts_at', label: 'Giờ bắt đầu', type: 'time', required: true },
            { name: 'ends_at', label: 'Giờ kết thúc', type: 'time', required: true },
          ]}
          initial={{
            label: `Buổi ${String((c.sessions.length || 0) + 1).padStart(2, '0')}`,
            date: today(),
            starts_at: '08:00',
            ends_at: '10:00',
          }}
          onClose={() => setNewSession(false)}
          onSave={async (d) => {
            const result = await api(`/classes/${c.id}/sessions`, 'POST', d);
            setChosen(result.id);
            return result;
          }}
        />
      )}
      {edit && (
        <EntityForm
          title={`Chỉnh sửa — ${edit.name}`}
          fields={[
            {
              name: 'present',
              label: 'Trạng thái điểm danh',
              options: [
                { value: 'true', label: 'Đã điểm danh' },
                { value: 'false', label: 'Chưa điểm danh' },
              ],
            },
          ]}
          initial={{ present: String(Boolean(edit.present)) }}
          onClose={() => setEdit(null)}
          onSave={(d) =>
            api(`/sessions/${sid}/attendance/${edit.id}`, 'PATCH', {
              present: d.present === 'true',
            })
          }
        >
          <Notice>Thay đổi sẽ được lưu dấu vết là thao tác của quản trị viên.</Notice>
        </EntityForm>
      )}
    </>
  );
}
