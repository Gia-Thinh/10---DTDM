import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CalendarDays,
  Camera,
  CreditCard,
  GraduationCap,
  LibraryBig,
  Settings,
} from 'lucide-react';
import { api, date, fileData, today } from '../api';
import { Badge, PageHeading, QueryState, useAction, useData, useToast } from '../common';
import { useMe } from '../main';

export function ProfilePage() {
  const q = useMe(),
    lq = useData('/loans');
  const u = q.data;
  const total = lq.data?.length || 0,
    active = lq.data?.filter((l: any) => !l.returned_on).length || 0;
  return (
    <>
      <PageHeading title="Hồ sơ cá nhân" description="Thông tin tài khoản và thẻ bạn đọc của bạn" />
      <QueryState query={q}>
        {u && (
          <>
            <div className="profile-grid">
              <section className="panel identity-card">
                <img className="profile-avatar" src={u.avatar} alt={'Ảnh đại diện ' + u.name} />
                <h2>{u.name}</h2>
                <Badge state="present">Sinh viên</Badge>
                <p>
                  <GraduationCap size={18} />
                  Mã sinh viên: <b>{u.student_code}</b>
                </p>
                <p>
                  <CreditCard size={18} />
                  Mã bạn đọc: <b>{u.reader_code}</b>
                </p>
                <Badge state="open">Đang hoạt động</Badge>
                <div className="join-date">
                  <CalendarDays size={16} />
                  Ngày tham gia: {date(u.created_at)}
                </div>
              </section>
              <section className="panel personal-info">
                <h2>Thông tin cá nhân</h2>
                <dl className="detail-list">
                  {[
                    ['Họ và tên', u.name],
                    ['Mã sinh viên', u.student_code],
                    ['Email', u.email],
                    ['Số điện thoại', u.phone],
                    ['Ngày sinh', date(u.birth_date)],
                    ['Địa chỉ', u.address || 'Chưa cập nhật'],
                    ['Mã bạn đọc', u.reader_code],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt>{label}:</dt>
                      <dd>{value}</dd>
                    </div>
                  ))}
                </dl>
                <QueryState query={lq}>
                  <div className="profile-stats">
                    <span>
                      <BookOpen size={18} />
                      Tổng lượt mượn: <b>{total}</b>
                    </span>
                    <span>
                      <LibraryBig size={18} />
                      Đang mượn: <b>{active}</b>
                    </span>
                    <span>
                      <BookOpen size={18} />
                      Đã trả: <b>{total - active}</b>
                    </span>
                  </div>
                </QueryState>
                <Link className="inline-link" to="/student/loans">
                  Xem sách của tôi <ArrowRight size={16} />
                </Link>
              </section>
            </div>
            <section className="panel settings-link">
              <span className="icon-box large">
                <Settings size={29} />
              </span>
              <div>
                <h2>Cài đặt hồ sơ</h2>
                <p>Cập nhật ảnh đại diện và thông tin cá nhân</p>
              </div>
              <Link className="btn" to="/student/profile/settings">
                Chỉnh sửa thông tin
                <ArrowRight size={17} />
              </Link>
            </section>
          </>
        )}
      </QueryState>
    </>
  );
}
export function ProfileSettings() {
  const q = useMe();
  return (
    <>
      <div className="breadcrumb">Hồ sơ cá nhân / Cài đặt hồ sơ</div>
      <Link className="back-link" to="/student/profile">
        <ArrowLeft size={15} />
        Quay lại hồ sơ
      </Link>
      <PageHeading
        title="Cài đặt hồ sơ"
        description="Cập nhật ảnh đại diện và thông tin cá nhân của bạn"
      />
      <QueryState query={q}>{q.data && <SettingsForm user={q.data} />}</QueryState>
    </>
  );
}
function SettingsForm({ user }: { user: any }) {
  const [d, setD] = useState({ ...user });
  const [avatar, setAvatar] = useState<File | null>(null);
  const [preview, setPreview] = useState(user.avatar);
  const [error, setError] = useState('');
  const action = useAction();
  const toast = useToast();
  const nav = useNavigate();
  return (
    <section className="panel profile-form">
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setError('');
          const ok = await action.run(async () => {
            try {
              await api('/me', 'PATCH', d);
              if (avatar) await api('/me/avatar', 'POST', { image: await fileData(avatar) });
            } catch (err) {
              setError((err as Error).message);
              throw err;
            }
          }, 'Đã cập nhật hồ sơ cá nhân.');
          if (ok) nav('/student/profile');
        }}
      >
        <h2>Ảnh đại diện</h2>
        <div className="avatar-editor">
          <img src={preview} alt="Ảnh đại diện" />
          <div>
            <label className="btn secondary file-button">
              <Camera size={16} />
              Thay ảnh đại diện
              <input
                type="file"
                accept="image/png,image/jpeg"
                onChange={async (e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  try {
                    const data = await fileData(f);
                    setAvatar(f);
                    setPreview(data);
                  } catch (err) {
                    toast((err as Error).message, true);
                  }
                }}
              />
            </label>
            <p className="muted">Định dạng JPG hoặc PNG, tối đa 5 MB</p>
          </div>
        </div>
        <h2>Thông tin cá nhân</h2>
        <div className="form-grid">
          {[
            ['name', 'Họ và tên', 'text'],
            ['student_code', 'Mã sinh viên', 'text'],
            ['email', 'Email', 'email'],
            ['phone', 'Số điện thoại', 'tel'],
            ['birth_date', 'Ngày sinh', 'date'],
            ['reader_code', 'Mã bạn đọc', 'text'],
            ['address', 'Địa chỉ', 'text'],
            ['created_at', 'Ngày tham gia', 'text'],
          ].map(([name, label, type]) => {
            const readOnly = ['student_code', 'reader_code', 'created_at'].includes(name);
            const required = ['name', 'email', 'phone'].includes(name);
            return (
              <label
                className={name === 'address' || name === 'created_at' ? 'full' : ''}
                key={name}
              >
                <span>
                  {label}
                  {required && <b className="required"> *</b>}
                </span>
                <input
                  type={type}
                  value={name === 'created_at' ? date(d[name]) : d[name] || ''}
                  required={required}
                  readOnly={readOnly}
                  max={type === 'date' ? today() : undefined}
                  onChange={(e) => setD({ ...d, [name]: e.target.value })}
                />
              </label>
            );
          })}
        </div>
        {error && (
          <p role="alert" className="form-error">
            {error}
          </p>
        )}
        <div className="form-actions">
          <Link className="btn secondary" to="/student/profile">
            Hủy
          </Link>
          <button className="btn" disabled={action.pending}>
            {action.pending ? 'Đang lưu…' : 'Lưu thay đổi'}
          </button>
        </div>
      </form>
    </section>
  );
}
