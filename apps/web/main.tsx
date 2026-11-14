import React, { useEffect } from 'react';
import ReactDOM from 'react-dom/client';
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BrowserRouter,
  Link,
  NavLink,
  Navigate,
  Outlet,
  Route,
  Routes,
  useNavigate,
} from 'react-router-dom';
import {
  Bell,
  BookOpen,
  CheckSquare,
  ChevronDown,
  Home,
  LibraryBig,
  LogOut,
  UserRound,
  Users,
} from 'lucide-react';
import '@fontsource/be-vietnam-pro/latin-400.css';
import '@fontsource/be-vietnam-pro/vietnamese-400.css';
import '@fontsource/be-vietnam-pro/latin-500.css';
import '@fontsource/be-vietnam-pro/vietnamese-500.css';
import '@fontsource/be-vietnam-pro/latin-600.css';
import '@fontsource/be-vietnam-pro/vietnamese-600.css';
import '@fontsource/be-vietnam-pro/latin-700.css';
import '@fontsource/be-vietnam-pro/vietnamese-700.css';
import { api, HttpError } from './api';
import { ToastProvider, QueryState, useAction } from './common';
import { AuthPage } from './pages/auth';
import { Dashboard, UsersPage } from './pages/admin';
import { BooksPage, LoansPage } from './pages/library';
import { AttendancePage, AttendanceDetail } from './pages/attendance';
import { ProfilePage, ProfileSettings } from './pages/profile';
import './styles.css';

const cache = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5000,
      refetchInterval: 15000,
      retry: (n, e) => !(e instanceof HttpError && [401, 403, 404].includes(e.status)) && n < 1,
    },
  },
});
export const useMe = () =>
  useQuery({
    queryKey: ['/me'],
    queryFn: async () => {
      try {
        return await api('/me');
      } catch (e) {
        if (e instanceof HttpError && e.status === 401) return null;
        throw e;
      }
    },
    retry: false,
  });
function Layout({ role }: { role: string }) {
  const me = useMe();
  const q = useQueryClient();
  const nav = useNavigate();
  const action = useAction();
  useEffect(() => {
    const expired = () => q.setQueryData(['/me'], null);
    window.addEventListener('session-expired', expired);
    return () => window.removeEventListener('session-expired', expired);
  }, [q]);
  if (me.isPending || me.isError)
    return (
      <QueryState query={me}>
        <></>
      </QueryState>
    );
  if (!me.data) return <Navigate to="/login" replace />;
  if (me.data.role !== role)
    return <Navigate to={me.data.role === 'admin' ? '/admin' : '/student'} replace />;
  const admin = role === 'admin';
  const prefix = admin ? '/admin' : '/student';
  const links = admin
    ? [
        [Home, 'Trang chủ', ''],
        [Users, 'Người dùng', '/users'],
        [BookOpen, 'Quản lý sách', '/books'],
        [LibraryBig, 'Sách đang mượn', '/loans'],
        [CheckSquare, 'Điểm danh', '/attendance'],
      ]
    : [
        [Home, 'Trang chủ', ''],
        [BookOpen, 'Sách của tôi', '/loans'],
        [CheckSquare, 'Điểm danh', '/attendance'],
        [UserRound, 'Hồ sơ cá nhân', '/profile'],
      ];
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" to={prefix} aria-label="SmartEdu Trang chủ">
          <img src="/assets/logo.svg" alt="SmartEdu" />
        </Link>
        <nav>
          {links.map(([Icon, label, path]) => {
            const ItemIcon = Icon as typeof Home;
            return (
              <NavLink key={String(path)} to={prefix + path} end={!path}>
                <ItemIcon size={19} />
                <span>{String(label)}</span>
              </NavLink>
            );
          })}
        </nav>
        <button
          className="logout"
          disabled={action.pending}
          onClick={async () => {
            if (await action.run(() => api('/auth/logout', 'POST'), 'Đã đăng xuất.')) {
              q.clear();
              nav('/login');
            }
          }}
        >
          <LogOut size={18} />
          Đăng xuất
        </button>
      </aside>
      <header className="topbar">
        <strong>{admin ? 'Hệ thống quản lý thư viện' : 'Không gian sinh viên'}</strong>
        <div className="topbar-right">
          <span className="bell" aria-hidden="true">
            <Bell size={20} />
          </span>
          <span className="topbar-divider" />
          {admin ? (
            <span className="account">
              <img src={me.data.avatar} alt="" />
              Quản trị viên
            </span>
          ) : (
            <Link className="account" to="/student/profile">
              <img src={me.data.avatar} alt="" />
              {me.data.name.split(' ').slice(-2).join(' ')}
              <ChevronDown size={15} />
            </Link>
          )}
        </div>
      </header>
      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}
function App() {
  return (
    <Routes>
      <Route path="/login" element={<AuthPage />} />
      <Route path="/register" element={<AuthPage register />} />
      <Route path="/admin" element={<Layout role="admin" />}>
        <Route index element={<Dashboard />} />
        <Route path="users" element={<UsersPage />} />
        <Route path="books" element={<BooksPage admin />} />
        <Route path="loans" element={<LoansPage admin />} />
        <Route path="attendance" element={<AttendancePage admin />} />
        <Route path="attendance/classes/:classId" element={<AttendanceDetail admin />} />
      </Route>
      <Route path="/student" element={<Layout role="student" />}>
        <Route index element={<BooksPage />} />
        <Route path="loans" element={<LoansPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="profile/settings" element={<ProfileSettings />} />
        <Route path="attendance" element={<AttendancePage />} />
        <Route
          path="attendance/classes/:classId/sessions/:sessionId"
          element={<AttendanceDetail />}
        />
      </Route>
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <QueryClientProvider client={cache}>
      <ToastProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </ToastProvider>
    </QueryClientProvider>
  </React.StrictMode>,
);
