import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import { api } from '../api';
import { useMe } from '../main';

export function AuthPage({ register = false }: { register?: boolean }) {
  const [show, setShow] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const nav = useNavigate();
  const cache = useQueryClient();
  const me = useMe();
  if (me.data) return <Navigate to={me.data.role === 'admin' ? '/admin' : '/student'} replace />;
  return (
    <div className="auth-page">
      <section className={'auth-card ' + (register ? 'register-card' : '')}>
        <img className="auth-logo" src="/assets/logo.svg" alt="SmartEdu" />
        <h1>{register ? 'Đăng ký tài khoản' : 'Đăng nhập'}</h1>
        <p className="auth-subtitle">
          {register
            ? 'Tạo tài khoản sinh viên để sử dụng SmartEdu'
            : 'Truy cập thư viện và điểm danh lớp học'}
        </p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setPending(true);
            setError('');
            setSuccess('');
            const form = new FormData(e.currentTarget);
            const d = Object.fromEntries(form);
            try {
              if (register) {
                if (d.password !== d.confirm_password)
                  throw new Error('Mật khẩu xác nhận không khớp.');
                await api('/auth/register', 'POST', d);
                setSuccess('Đăng ký thành công. Bạn có thể đăng nhập ngay.');
              } else {
                const u = await api('/auth/login', 'POST', {
                  identifier: d.identifier,
                  password: d.password,
                  remember: d.remember === 'on',
                });
                cache.clear();
                cache.setQueryData(['/me'], u);
                nav(u.role === 'admin' ? '/admin' : '/student');
              }
            } catch (err) {
              setError((err as Error).message);
            } finally {
              setPending(false);
            }
          }}
        >
          <div className={register ? 'form-grid' : 'auth-fields'}>
            {register && (
              <>
                <label>
                  <span>
                    Họ và tên <b className="required">*</b>
                  </span>
                  <input name="name" required autoComplete="name" placeholder="Nguyễn Minh Anh" />
                </label>
                <label>
                  <span>
                    Mã sinh viên <b className="required">*</b>
                  </span>
                  <input name="student_code" required placeholder="Nhập mã sinh viên" />
                </label>
              </>
            )}
            <label className={register ? '' : 'full'}>
              <span>{register ? 'Email' : 'Email hoặc mã sinh viên'}</span>
              <div className="input-icon">
                <Mail size={17} />
                <input
                  type={register ? 'email' : 'text'}
                  name={register ? 'email' : 'identifier'}
                  autoComplete="username"
                  required
                  placeholder={register ? 'email@example.com' : 'Nhập email hoặc mã sinh viên'}
                />
              </div>
            </label>
            {register && (
              <label>
                <span>
                  Số điện thoại <b className="required">*</b>
                </span>
                <input
                  name="phone"
                  type="tel"
                  required
                  autoComplete="tel"
                  placeholder="0901 234 567"
                />
              </label>
            )}
            <label>
              <span>Mật khẩu</span>
              <div className="input-icon">
                <LockKeyhole size={17} />
                <input
                  type={show ? 'text' : 'password'}
                  name="password"
                  required
                  minLength={register ? 8 : undefined}
                  maxLength={128}
                  autoComplete={register ? 'new-password' : 'current-password'}
                  placeholder={register ? 'Ít nhất 8 ký tự' : 'Nhập mật khẩu'}
                />
                <button
                  type="button"
                  aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  onClick={() => setShow(!show)}
                >
                  {show ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </label>
            {register && (
              <label>
                <span>Xác nhận mật khẩu</span>
                <input
                  name="confirm_password"
                  type={show ? 'text' : 'password'}
                  required
                  minLength={8}
                  autoComplete="new-password"
                  placeholder="Nhập lại mật khẩu"
                />
              </label>
            )}
          </div>
          {!register && (
            <label className="remember">
              <input name="remember" type="checkbox" />
              Ghi nhớ đăng nhập
            </label>
          )}
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          {success && (
            <p className="form-success" role="status">
              {success}
            </p>
          )}
          <button className="btn auth-submit" disabled={pending}>
            {pending ? 'Đang xử lý…' : register ? 'Đăng ký' : 'Đăng nhập'}
          </button>
        </form>
        <p className="auth-footer">
          {register ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}{' '}
          <Link to={register ? '/login' : '/register'}>{register ? 'Đăng nhập' : 'Đăng ký'}</Link>
        </p>
      </section>
    </div>
  );
}
