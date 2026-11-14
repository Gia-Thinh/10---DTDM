import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { createApp } from '../apps/api/app.js';
import { seed } from '../db/seed.js';
import { addDays, today } from '../apps/api/domain.js';

test('SmartEdu API: authentication, authorization and transactional business flows', async (t) => {
  const directory = resolve('.test-data', randomUUID());
  mkdirSync(directory, { recursive: true });
  const databasePath = resolve(directory, 'test.sqlite');
  let instance = createApp({ databasePath, uploadDir: resolve(directory, 'uploads') });
  seed(instance.db);
  let server = instance.app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  let origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  async function request(path: string, method = 'GET', data?: unknown, cookie = '') {
    const response = await fetch(origin + '/api' + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-SmartEdu': '1',
        ...(cookie ? { Cookie: cookie } : {}),
      },
      ...(data !== undefined ? { body: JSON.stringify(data) } : {}),
    });
    return {
      status: response.status,
      data: await response.json(),
      cookie: response.headers.get('set-cookie')?.split(';')[0] || '',
    };
  }
  const login = async (identifier: string) =>
    (await request('/auth/login', 'POST', { identifier, password: 'SmartEdu@123' })).cookie;
  let admin = '',
    student = '',
    other = '';
  try {
    await t.test(
      'health, persistent sessions, student registration cannot grant admin',
      async () => {
        assert.equal((await request('/health')).status, 200);
        assert.equal((await request('/users')).status, 401);
        admin = await login('admin@smartedu.local');
        student = await login('2251120001');
        other = await login('2251120002');
        assert.ok(admin);
        assert.equal((await request('/users', 'GET', undefined, student)).status, 403);
        const registered = await request('/auth/register', 'POST', {
          name: 'Sinh viên mới',
          student_code: 'TEST001',
          email: 'new@example.com',
          phone: '0901234567',
          password: 'DemoPass123',
          role: 'admin',
        });
        assert.equal(registered.status, 201);
        assert.equal(registered.data.role, 'student');
        assert.equal(registered.data.password_hash, undefined);
        const fresh = await request('/auth/login', 'POST', {
          identifier: 'TEST001',
          password: 'DemoPass123',
        });
        assert.deepEqual((await request('/classes', 'GET', undefined, fresh.cookie)).data, []);
        assert.equal(
          (await request('/sessions/session-1', 'GET', undefined, fresh.cookie)).status,
          403,
        );
        assert.equal(
          (await request('/auth/login', 'POST', { identifier: 'TEST001', password: 'wrong' }))
            .status,
          401,
        );
      },
    );
    await t.test('class membership and frozen rosters preserve historical counts', async () => {
      const created = await request(
        '/classes',
        'POST',
        { code: 'TEST101', name: 'Lớp kiểm thử' },
        admin,
      );
      assert.equal(created.status, 201);
      const cid = created.data.id;
      await request(
        `/classes/${cid}/enrollments`,
        'PUT',
        { user_ids: ['student-1', 'student-2', 'student-1'] },
        admin,
      );
      const createdSession = await request(
        `/classes/${cid}/sessions`,
        'POST',
        { label: 'Buổi 01', date: today(), starts_at: '08:00', ends_at: '10:00' },
        admin,
      );
      const sid = createdSession.data.id;
      assert.equal(createdSession.status, 201);
      assert.equal(
        (await request(`/sessions/${sid}/status`, 'PATCH', { status: 'open' }, admin)).status,
        200,
      );
      await request(
        `/classes/${cid}/enrollments`,
        'PUT',
        { user_ids: ['student-2', 'student-3'] },
        admin,
      );
      const detail = await request(`/sessions/${sid}`, 'GET', undefined, admin);
      assert.equal(detail.data.roster.length, 2);
      assert.ok(detail.data.roster.some((u: any) => u.id === 'student-1'));
      assert.equal((await request(`/sessions/${sid}`, 'GET', undefined, student)).status, 403);
    });
    await t.test(
      'duplicate/concurrent attendance, closed sessions and administrator audit',
      async () => {
        const results = await Promise.all(
          Array.from({ length: 3 }, () =>
            request('/sessions/session-1/attendance', 'POST', {}, student),
          ),
        );
        assert.ok(results.every((r) => r.status === 200));
        assert.equal(
          instance.db.get(
            "SELECT count(*) n FROM attendance WHERE session_id='session-1' AND user_id='student-1'",
          ).n,
          1,
        );
        await request('/sessions/session-1/status', 'PATCH', { status: 'closed' }, admin);
        assert.equal(
          (await request('/sessions/session-1/attendance', 'POST', {}, student)).status,
          409,
        );
        await request(
          '/sessions/session-1/attendance/student-1',
          'PATCH',
          { present: false },
          admin,
        );
        const personal = await request('/sessions/session-1', 'GET', undefined, student);
        assert.equal(personal.data.attendance.present, 0);
        assert.equal(personal.data.attendance.source, 'admin');
        assert.equal(personal.data.roster, undefined);
        assert.equal(instance.db.get('SELECT count(*) n FROM attendance_audit').n, 1);
        assert.equal(
          (await request('/sessions/session-1/status', 'PATCH', { status: 'open' }, admin)).status,
          409,
        );
      },
    );
    await t.test(
      'inventory, cross-account renewal, duplicate pending requests and decisions',
      async () => {
        const before = (await request('/books', 'GET', undefined, admin)).data.find(
          (b: any) => b.id === 'book-7',
        ).available;
        const data = {
          user_id: 'student-1',
          copy_id: 'copy-7-2',
          borrowed_on: today(),
          due_on: addDays(today(), 7),
        };
        const made = await request('/loans', 'POST', data, admin);
        assert.equal(made.status, 201);
        const lid = made.data.id;
        const duplicate = await Promise.all([
          request('/loans', 'POST', data, admin),
          request('/loans', 'POST', data, admin),
        ]);
        assert.ok(duplicate.every((r) => r.status === 409));
        assert.equal(
          (await request('/books', 'GET', undefined, student)).data.find(
            (b: any) => b.id === 'book-7',
          ).available,
          before - 1,
        );
        assert.equal((await request(`/loans/${lid}/renewals`, 'POST', {}, other)).status, 404);
        const renewal = await request(`/loans/${lid}/renewals`, 'POST', {}, student);
        assert.equal(renewal.status, 201);
        assert.equal((await request(`/loans/${lid}/renewals`, 'POST', {}, student)).status, 409);
        assert.equal(
          (
            await request(
              `/renewals/${renewal.data.id}`,
              'PATCH',
              { status: 'approved', due_on: addDays(today(), 14) },
              admin,
            )
          ).status,
          200,
        );
        assert.equal(
          instance.db.get('SELECT due_on FROM loans WHERE id=?', lid).due_on,
          addDays(today(), 14),
        );
        const again = await request(`/loans/${lid}/renewals`, 'POST', {}, student);
        assert.equal(
          (
            await request(
              `/renewals/${again.data.id}`,
              'PATCH',
              { status: 'rejected', note: 'Đã duyệt gia hạn trước đó.' },
              admin,
            )
          ).status,
          200,
        );
        assert.equal((await request(`/loans/${lid}/return`, 'POST', {}, student)).status, 403);
        assert.equal((await request(`/loans/${lid}/return`, 'POST', {}, admin)).status, 200);
        assert.equal((await request(`/loans/${lid}/return`, 'POST', {}, admin)).status, 409);
        assert.equal(
          (await request('/books', 'GET', undefined, admin)).data.find(
            (b: any) => b.id === 'book-7',
          ).available,
          before,
        );
        assert.equal((await request(`/loans/${lid}/renewals`, 'POST', {}, student)).status, 409);
      },
    );
    await t.test(
      'book totals, profile ownership, upload validation, CSRF and seed idempotency',
      async () => {
        const book = (await request('/books', 'GET', undefined, admin)).data.find(
          (b: any) => b.id === 'book-1',
        );
        assert.equal(
          (await request('/books/book-1', 'PATCH', { ...book, total: 0 }, admin)).status,
          409,
        );
        assert.equal(
          (await request('/books', 'GET', undefined, admin)).data.find(
            (b: any) => b.id === 'book-1',
          ).total,
          book.total,
        );
        assert.equal(
          (
            await request(
              '/me/avatar',
              'POST',
              { image: 'data:image/png;base64,SGVsbG8=' },
              student,
            )
          ).status,
          400,
        );
        assert.equal(
          (
            await fetch(origin + '/api/me', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json', Cookie: student },
              body: '{}',
            })
          ).status,
          403,
        );
        const own = (await request('/me', 'GET', undefined, student)).data;
        await request(
          '/me',
          'PATCH',
          { ...own, name: 'Nguyễn Minh Anh Test', student_code: 'HACK', role: 'admin' },
          student,
        );
        const changed = (await request('/me', 'GET', undefined, student)).data;
        assert.equal(changed.name, 'Nguyễn Minh Anh Test');
        assert.equal(changed.student_code, '2251120001');
        assert.equal(changed.role, 'student');
        assert.equal(seed(instance.db), false);
        assert.equal(
          instance.db.get("SELECT name FROM users WHERE id='student-1'").name,
          changed.name,
        );
      },
    );
    await t.test(
      'profile, sessions and loan changes persist after application restart; logout revokes',
      async () => {
        await new Promise<void>((resolve) => server.close(() => resolve()));
        instance.db.close();
        instance = createApp({ databasePath, uploadDir: resolve(directory, 'uploads') });
        server = instance.app.listen(0, '127.0.0.1');
        await once(server, 'listening');
        origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
        assert.equal(
          (await request('/me', 'GET', undefined, student)).data.name,
          'Nguyễn Minh Anh Test',
        );
        assert.equal(
          (await request('/sessions/session-1', 'GET', undefined, student)).data.status,
          'closed',
        );
        const ownLoans = (await request('/loans', 'GET', undefined, student)).data;
        assert.ok(ownLoans.every((l: any) => l.user_id === 'student-1'));
        assert.equal((await request('/auth/logout', 'POST', {}, student)).status, 200);
        assert.equal((await request('/me', 'GET', undefined, student)).status, 401);
      },
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    instance.db.close();
  }
});
