import express, { type Request, type Response, type NextFunction } from 'express';
import { randomBytes } from 'node:crypto';
import { resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { z } from 'zod';
import { config } from './config.js';
import { Store } from './database.js';
import {
  AppError,
  addDays,
  dateSchema,
  fail,
  hashPassword,
  id,
  now,
  profileSchema,
  registerSchema,
  timeSchema,
  today,
  tokenHash,
  verifyPassword,
} from './domain.js';
import * as service from './services.js';
import { LocalFileStorage } from './storage.js';

type AuthRequest = Request & { user?: any; token?: string };
export function createApp(options: Partial<typeof config> = {}) {
  const settings = { ...config, ...options };
  const db = new Store(settings.databasePath);
  db.migrate();
  const storage = new LocalFileStorage(settings.uploadDir);
  const app = express();
  app.disable('x-powered-by');
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    if (req.path.startsWith('/api')) res.setHeader('Cache-Control', 'no-store');
    if (!['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      const origin = req.get('origin');
      const own = `${req.protocol}://${req.get('host')}`;
      if ((origin && origin !== settings.origin && origin !== own) || req.get('X-SmartEdu') !== '1')
        return next(new AppError(403, 'Yêu cầu không hợp lệ. Vui lòng tải lại trang.'));
    }
    next();
  });
  app.use(express.json({ limit: '8mb' }));
  app.get('/api/health', (_req, res) =>
    res.json({ status: 'ok', database: db.get('SELECT 1 ready').ready === 1 }),
  );
  const auth = (req: AuthRequest, _res: Response, next: NextFunction) => {
    const raw = req.headers.cookie
      ?.split(';')
      .map((c) => c.trim())
      .find((c) => c.startsWith('smartedu_session='))
      ?.slice(17);
    if (!raw) return next(new AppError(401, 'Vui lòng đăng nhập.'));
    const session = db.get(
      'SELECT user_id FROM auth_sessions WHERE token_hash=? AND expires_at>?',
      tokenHash(raw),
      now(),
    );
    const user = session ? service.getUser(db, session.user_id) : null;
    if (!user || !user.active)
      return next(new AppError(401, 'Phiên đăng nhập đã hết hạn hoặc tài khoản không hoạt động.'));
    req.user = user;
    req.token = raw;
    next();
  };
  const admin = (req: AuthRequest, _res: Response, next: NextFunction) =>
    req.user?.role === 'admin'
      ? next()
      : next(new AppError(403, 'Chỉ quản trị viên được thực hiện thao tác này.'));
  const student = (req: AuthRequest, _res: Response, next: NextFunction) =>
    req.user?.role === 'student' ? next() : next(new AppError(403, 'Thao tác dành cho sinh viên.'));
  const key = (req: Request, name = 'id') => String(req.params[name]);
  const cookie = {
    httpOnly: true,
    sameSite: 'strict' as const,
    secure: settings.secureCookie,
    path: '/',
  };
  const attempts = new Map<string, { count: number; until: number }>();
  const limit = (req: Request) => {
    const ip = req.ip || 'local';
    let a = attempts.get(ip);
    if (!a || a.until < Date.now()) {
      a = { count: 0, until: Date.now() + 60000 };
      attempts.set(ip, a);
    }
    if (++a.count > 30) fail(429, 'Bạn thao tác quá nhiều. Vui lòng thử lại sau một phút.');
  };
  app.post('/api/auth/register', (req, res) => {
    limit(req);
    const data = registerSchema.parse(req.body);
    const uid = id();
    db.run(
      'INSERT INTO users(id,role,name,student_code,reader_code,email,phone,password_hash,birth_date,address,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      uid,
      'student',
      data.name,
      data.student_code,
      'ND-' + uid.slice(0, 8),
      data.email,
      data.phone,
      hashPassword(data.password),
      data.birth_date,
      data.address,
      now(),
    );
    res.status(201).json(service.getUser(db, uid));
  });
  app.post('/api/auth/login', (req, res) => {
    limit(req);
    const data = z
      .object({
        identifier: z.string().trim().min(1).max(160),
        password: z.string().max(128),
        remember: z.boolean().optional(),
      })
      .parse(req.body);
    const u = db.get(
      'SELECT * FROM users WHERE deleted_at IS NULL AND (email=? COLLATE NOCASE OR student_code=?)',
      data.identifier,
      data.identifier,
    );
    const valid = verifyPassword(
      data.password,
      u?.password_hash || '0123456789abcdef:' + '00'.repeat(64),
    );
    if (!u || !valid || !u.active)
      fail(401, 'Email/mã sinh viên hoặc mật khẩu không đúng, hoặc tài khoản đã khóa.');
    const token = randomBytes(32).toString('hex');
    const duration = (data.remember ? 30 : 1) * 86400000;
    db.run('DELETE FROM auth_sessions WHERE expires_at<?', now());
    db.run(
      'INSERT INTO auth_sessions VALUES (?,?,?)',
      tokenHash(token),
      u.id,
      new Date(Date.now() + duration).toISOString(),
    );
    res.cookie('smartedu_session', token, {
      ...cookie,
      ...(data.remember ? { maxAge: duration } : {}),
    });
    res.json(service.getUser(db, u.id));
  });
  app.post('/api/auth/logout', auth, (req: AuthRequest, res) => {
    db.run('DELETE FROM auth_sessions WHERE token_hash=?', tokenHash(req.token!));
    res.clearCookie('smartedu_session', cookie).json({ ok: true });
  });
  app.use('/api', auth);
  app.get('/api/me', (req: AuthRequest, res) =>
    res.json({
      ...req.user,
      ...db.get(
        'SELECT count(*) total_loans,COALESCE(sum(CASE WHEN returned_on IS NULL THEN 1 ELSE 0 END),0) active_loans FROM loans WHERE user_id=?',
        req.user.id,
      ),
    }),
  );
  app.patch('/api/me', (req: AuthRequest, res) => {
    const data = profileSchema.parse(req.body);
    db.run(
      'UPDATE users SET name=?,email=?,phone=?,birth_date=?,address=? WHERE id=?',
      data.name,
      data.email,
      data.phone,
      data.birth_date,
      data.address,
      req.user.id,
    );
    res.json(service.getUser(db, req.user.id));
  });
  app.post('/api/me/avatar', (req: AuthRequest, res) => {
    const { image } = z.object({ image: z.string().max(7500000) }).parse(req.body);
    const url = storage.saveImage(image);
    db.run('UPDATE users SET avatar=? WHERE id=?', url, req.user.id);
    res.json({ url });
  });
  app.post('/api/uploads', admin, (req, res) => {
    const { image } = z.object({ image: z.string().max(7500000) }).parse(req.body);
    res.json({ url: storage.saveImage(image) });
  });
  app.get('/api/users', admin, (_req, res) => res.json(service.users(db)));
  app.post('/api/users', admin, (req, res) => {
    const data = registerSchema.parse(req.body);
    const uid = id();
    db.run(
      'INSERT INTO users(id,role,name,student_code,reader_code,email,phone,password_hash,birth_date,address,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
      uid,
      'student',
      data.name,
      data.student_code,
      'ND-' + uid.slice(0, 8),
      data.email,
      data.phone,
      hashPassword(data.password),
      data.birth_date,
      data.address,
      now(),
    );
    res.status(201).json(service.getUser(db, uid));
  });
  app.patch('/api/users/:id', admin, (req, res) => {
    const data = profileSchema
      .extend({ student_code: z.string().regex(/^[A-Za-z0-9_-]{4,24}$/), active: z.boolean() })
      .parse(req.body);
    if (
      !db.get("SELECT id FROM users WHERE id=? AND role='student' AND deleted_at IS NULL", key(req))
    )
      fail(404, 'Không tìm thấy sinh viên.');
    db.run(
      'UPDATE users SET name=?,email=?,phone=?,birth_date=?,address=?,student_code=?,active=? WHERE id=?',
      data.name,
      data.email,
      data.phone,
      data.birth_date,
      data.address,
      data.student_code,
      Number(data.active),
      key(req),
    );
    res.json(service.getUser(db, key(req)));
  });
  app.get('/api/books', (_req, res) => res.json(service.books(db)));
  app.delete('/api/users/:id', admin, (req, res) => {
    service.deleteUser(db, key(req));
    res.json({ ok: true });
  });
  const bookSchema = z.object({
    code: z.string().trim().min(1).max(30),
    title: z.string().trim().min(1).max(200),
    author: z.string().trim().min(1).max(150),
    publisher: z.string().trim().max(100),
    category: z.string().trim().min(1).max(200),
    description: z.string().max(3000).default(''),
    cover: z
      .string()
      .regex(/^\/(assets|uploads)\/[A-Za-z0-9_.-]+$/)
      .default('/assets/fallback-cover.svg'),
    total: z.number().int().min(0).max(1000),
  });
  app.post('/api/books', admin, (req, res) =>
    res.status(201).json(service.saveBook(db, null, bookSchema.parse(req.body))),
  );
  app.patch('/api/books/:id', admin, (req, res) =>
    res.json(service.saveBook(db, key(req), bookSchema.parse(req.body))),
  );
  app.delete('/api/books/:id', admin, (req, res) => {
    service.deleteBook(db, key(req));
    res.json({ ok: true });
  });
  app.get('/api/classes', (req: AuthRequest, res) => res.json(service.classes(db, req.user)));
  const classSchema = z.object({
    code: z.string().trim().min(1).max(30),
    name: z.string().trim().min(2).max(150),
  });
  app.post('/api/classes', admin, (req, res) => {
    const d = classSchema.parse(req.body);
    const uid = id();
    db.run('INSERT INTO classes VALUES (?,?,?)', uid, d.code, d.name);
    res.status(201).json({ id: uid, ...d });
  });
  app.patch('/api/classes/:id', admin, (req, res) => {
    const d = classSchema.parse(req.body);
    if (!db.run('UPDATE classes SET code=?,name=? WHERE id=?', d.code, d.name, key(req)).changes)
      fail(404, 'Không tìm thấy lớp.');
    res.json({ id: key(req), ...d });
  });
  app.put('/api/classes/:id/enrollments', admin, (req, res) => {
    const { user_ids } = z.object({ user_ids: z.array(z.string()).max(1000) }).parse(req.body);
    db.transaction(() => {
      if (!db.get('SELECT id FROM classes WHERE id=?', key(req))) fail(404, 'Không tìm thấy lớp.');
      for (const uid of user_ids)
        if (
          !db.get("SELECT id FROM users WHERE id=? AND role='student' AND deleted_at IS NULL", uid)
        )
          fail(400, 'Danh sách chứa tài khoản không phải sinh viên.');
      db.run('DELETE FROM enrollments WHERE class_id=?', key(req));
      for (const uid of new Set(user_ids))
        db.run('INSERT INTO enrollments VALUES (?,?)', key(req), uid);
    });
    res.json({ ok: true });
  });
  app.post('/api/classes/:id/sessions', admin, (req, res) => {
    const d = z
      .object({
        label: z.string().trim().min(1).max(60),
        date: dateSchema,
        starts_at: timeSchema,
        ends_at: timeSchema,
      })
      .parse(req.body);
    if (d.ends_at <= d.starts_at) fail(400, 'Giờ kết thúc phải sau giờ bắt đầu.');
    if (!db.get('SELECT id FROM classes WHERE id=?', key(req))) fail(404, 'Không tìm thấy lớp.');
    const uid = id();
    db.run(
      'INSERT INTO course_sessions(id,class_id,label,date,starts_at,ends_at) VALUES (?,?,?,?,?,?)',
      uid,
      key(req),
      d.label,
      d.date,
      d.starts_at,
      d.ends_at,
    );
    res.status(201).json({ id: uid, ...d, status: 'planned' });
  });
  app.get('/api/sessions/:id', (req: AuthRequest, res) => {
    const s = service.session(db, key(req));
    if (req.user.role === 'student') {
      service.assertStudentAccess(db, s, req.user.id);
      res.json({
        ...s,
        attendance:
          db.get(
            'SELECT present,marked_at,source FROM attendance WHERE session_id=? AND user_id=?',
            s.id,
            req.user.id,
          ) || null,
      });
    } else res.json({ ...s, roster: service.roster(db, s) });
  });
  app.patch('/api/sessions/:id/status', admin, (req, res) => {
    const { status } = z.object({ status: z.enum(['open', 'closed']) }).parse(req.body);
    res.json(service.setSessionStatus(db, key(req), status));
  });
  app.post('/api/sessions/:id/attendance', student, (req: AuthRequest, res) =>
    res.json(service.markAttendance(db, key(req), req.user.id)),
  );
  app.patch('/api/sessions/:id/attendance/:userId', admin, (req: AuthRequest, res) => {
    const { present } = z.object({ present: z.boolean() }).parse(req.body);
    service.editAttendance(db, key(req), key(req, 'userId'), present, req.user.id);
    res.json({ ok: true });
  });
  app.get('/api/loans', (req: AuthRequest, res) =>
    res.json(service.loans(db, req.user.role === 'student' ? req.user.id : undefined)),
  );
  app.post('/api/loans', admin, (req, res) => {
    const d = z
      .object({
        user_id: z.string(),
        copy_id: z.string(),
        borrowed_on: dateSchema,
        due_on: dateSchema,
      })
      .parse(req.body);
    res.status(201).json({ id: service.createLoan(db, d) });
  });
  app.post('/api/loans/:id/return', admin, (req, res) => {
    service.returnLoan(db, key(req));
    res.json({ ok: true });
  });
  app.post('/api/loans/:id/renewals', student, (req: AuthRequest, res) =>
    res.status(201).json({ id: service.requestRenewal(db, key(req), req.user.id) }),
  );
  app.get('/api/renewals', admin, (_req, res) =>
    res.json(
      db.all(
        'SELECT r.*,l.code loan_code,l.due_on,b.title,u.name user_name FROM renewal_requests r JOIN loans l ON l.id=r.loan_id JOIN book_copies c ON c.id=l.copy_id JOIN books b ON b.id=c.book_id JOIN users u ON u.id=l.user_id ORDER BY r.created_at DESC',
      ),
    ),
  );
  app.patch('/api/renewals/:id', admin, (req: AuthRequest, res) => {
    const d = z
      .object({
        status: z.enum(['approved', 'rejected']),
        due_on: dateSchema.optional(),
        note: z.string().max(500).default(''),
      })
      .parse(req.body);
    service.decideRenewal(db, key(req), d.status, d.due_on, d.note, req.user.id);
    res.json({ ok: true });
  });
  app.get('/api/dashboard', admin, (_req, res) => {
    const all = service.loans(db);
    const active = all.filter((l) => !l.returned_on);
    const weekly = Array.from({ length: 7 }, (_, i) => {
      const date = addDays(today(), i - 6);
      return { date, count: all.filter((l) => l.borrowed_on === date).length };
    });
    const open = service
      .classes(db, { role: 'admin' })
      .flatMap((c) =>
        c.sessions
          .filter((s: any) => s.status === 'open')
          .map((s: any) => ({ ...s, class_id: c.id, class_name: c.name, class_code: c.code })),
      );
    res.json({
      books: db.get('SELECT count(*) n FROM books WHERE deleted_at IS NULL').n,
      copies: db.get('SELECT count(*) n FROM book_copies WHERE retired=0').n,
      users: db.get("SELECT count(*) n FROM users WHERE role='student' AND deleted_at IS NULL").n,
      active: active.length,
      overdue: active.filter((l) => l.state === 'overdue').length,
      weekly,
      open,
      recent: all.slice(0, 5),
    });
  });
  app.use('/api', (_req, res) => res.status(404).json({ message: 'API không tồn tại.' }));
  app.use(
    '/uploads',
    express.static(settings.uploadDir, {
      dotfiles: 'deny',
      index: false,
      setHeaders: (res) => res.setHeader('Content-Security-Policy', "default-src 'none'; sandbox"),
    }),
  );
  const web = resolve('dist/web');
  if (existsSync(web)) {
    app.use(express.static(web));
    app.get('/{*path}', (_req, res) => res.sendFile(resolve(web, 'index.html')));
  }
  app.use((error: any, _req: Request, res: Response, _next: NextFunction) => {
    if (error instanceof z.ZodError)
      return res
        .status(400)
        .json({ message: 'Dữ liệu không hợp lệ. ' + error.issues.map((i) => i.message).join(' ') });
    if (error instanceof AppError) return res.status(error.status).json({ message: error.message });
    if (String(error?.message).includes('UNIQUE constraint'))
      return res.status(409).json({
        message: 'Thông tin bị trùng (email, mã sinh viên, mã sách/lớp hoặc yêu cầu đang tồn tại).',
      });
    if (error?.type === 'entity.too.large')
      return res.status(413).json({ message: 'File hoặc dữ liệu gửi lên quá lớn.' });
    if (error instanceof SyntaxError)
      return res.status(400).json({ message: 'Dữ liệu gửi lên không hợp lệ.' });
    console.error(error);
    res.status(500).json({ message: 'Có lỗi hệ thống. Vui lòng thử lại.' });
  });
  return { app, db };
}
