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

test('Deletion: authorization, active loan guards, history and persistence', async (t) => {
  const directory = resolve('.test-data', randomUUID());
  mkdirSync(directory, { recursive: true });
  const options = {
    databasePath: resolve(directory, 'delete.sqlite'),
    uploadDir: resolve(directory, 'uploads'),
  };
  let instance = createApp(options);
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
    request('/auth/login', 'POST', { identifier, password: 'SmartEdu@123' });
  const admin = (await login('admin@smartedu.local')).cookie;
  const student = (await login('2251120001')).cookie;
  const target = (await login('2251120005')).cookie;
  let historicalLoan = '';
  let historicalRenewal = '';
  const book = (await request('/books', 'GET', undefined, admin)).data.find(
    (b: any) => b.id === 'book-8',
  );
  const user = (await request('/me', 'GET', undefined, target)).data;
  try {
    await t.test('only Admin can delete; Admin accounts are protected', async () => {
      assert.equal((await request('/users/student-5', 'DELETE')).status, 401);
      assert.equal((await request('/users/student-5', 'DELETE', undefined, student)).status, 403);
      assert.equal((await request('/books/book-8', 'DELETE', undefined, student)).status, 403);
      assert.equal((await request('/users/admin', 'DELETE', undefined, admin)).status, 403);
      assert.equal((await request('/users/not-found', 'DELETE', undefined, admin)).status, 404);
      assert.equal((await request('/books/not-found', 'DELETE', undefined, admin)).status, 404);
      assert.equal(
        instance.db.get("SELECT deleted_at FROM users WHERE id='student-5'").deleted_at,
        null,
      );
    });
    await t.test(
      'active loans block deletion without changing memberships, sessions or copies',
      async () => {
        assert.equal((await request('/users/student-1', 'DELETE', undefined, admin)).status, 409);
        assert.equal((await request('/books/book-1', 'DELETE', undefined, admin)).status, 409);
        assert.equal(
          instance.db.get("SELECT active,deleted_at FROM users WHERE id='student-1'").active,
          1,
        );
        assert.equal(
          instance.db.get("SELECT count(*) n FROM enrollments WHERE user_id='student-1'").n,
          3,
        );
        assert.equal(
          instance.db.get("SELECT deleted_at FROM books WHERE id='book-1'").deleted_at,
          null,
        );
        assert.equal(
          instance.db.get("SELECT count(*) n FROM book_copies WHERE book_id='book-1' AND retired=0")
            .n,
          12,
        );
        assert.equal((await request('/me', 'GET', undefined, student)).status, 200);
      },
    );
    await t.test(
      'deleting a user revokes sessions and removes current enrollment while retaining history',
      async () => {
        historicalLoan = (
          await request(
            '/loans',
            'POST',
            {
              user_id: 'student-5',
              copy_id: 'copy-8-1',
              borrowed_on: today(),
              due_on: addDays(today(), 7),
            },
            admin,
          )
        ).data.id;
        historicalRenewal = (await request(`/loans/${historicalLoan}/renewals`, 'POST', {}, target))
          .data.id;
        assert.equal(
          (
            await request(
              `/renewals/${historicalRenewal}`,
              'PATCH',
              { status: 'approved', due_on: addDays(today(), 14) },
              admin,
            )
          ).status,
          200,
        );
        assert.equal(
          (await request(`/loans/${historicalLoan}/return`, 'POST', {}, admin)).status,
          200,
        );
        assert.equal((await request('/users/student-5', 'DELETE', undefined, admin)).status, 200);
        assert.ok(instance.db.get("SELECT deleted_at FROM users WHERE id='student-5'").deleted_at);
        assert.ok(
          !(await request('/users', 'GET', undefined, admin)).data.some(
            (u: any) => u.id === 'student-5',
          ),
        );
        assert.equal((await request('/me', 'GET', undefined, target)).status, 401);
        assert.equal((await login('2251120005')).status, 401);
        assert.equal(
          instance.db.get("SELECT count(*) n FROM auth_sessions WHERE user_id='student-5'").n,
          0,
        );
        assert.equal(
          instance.db.get("SELECT count(*) n FROM enrollments WHERE user_id='student-5'").n,
          0,
        );
        const detail = (await request('/sessions/session-1', 'GET', undefined, admin)).data;
        assert.equal(detail.roster.length, 12);
        assert.ok(detail.roster.some((u: any) => u.id === 'student-5' && u.present === 1));
        assert.equal((await request('/dashboard', 'GET', undefined, admin)).data.users, 11);
        assert.ok(
          (await request('/loans', 'GET', undefined, admin)).data.some(
            (l: any) => l.id === historicalLoan && l.user_name === user.name,
          ),
        );
        assert.ok(instance.db.get('SELECT id FROM renewal_requests WHERE id=?', historicalRenewal));
        assert.equal(
          (await request('/users/student-5', 'PATCH', { ...user, active: true }, admin)).status,
          404,
        );
        assert.equal(
          (await request('/classes/class-1/enrollments', 'PUT', { user_ids: ['student-5'] }, admin))
            .status,
          400,
        );
        assert.equal(
          (
            await request(
              '/loans',
              'POST',
              {
                user_id: 'student-5',
                copy_id: 'copy-8-2',
                borrowed_on: today(),
                due_on: addDays(today(), 7),
              },
              admin,
            )
          ).status,
          400,
        );
        assert.equal((await request('/users/student-5', 'DELETE', undefined, admin)).status, 404);
      },
    );
    await t.test(
      'deleting a book removes its copies from availability and preserves returned loan titles',
      async () => {
        assert.equal((await request('/books/book-8', 'DELETE', undefined, admin)).status, 200);
        assert.ok(
          !(await request('/books', 'GET', undefined, student)).data.some(
            (b: any) => b.id === 'book-8',
          ),
        );
        assert.equal(
          instance.db.get("SELECT count(*) n FROM book_copies WHERE book_id='book-8' AND retired=0")
            .n,
          0,
        );
        const dashboard = (await request('/dashboard', 'GET', undefined, admin)).data;
        assert.equal(dashboard.books, 7);
        assert.equal(dashboard.copies, 71);
        const historic = (await request('/loans', 'GET', undefined, admin)).data.find(
          (l: any) => l.id === historicalLoan,
        );
        assert.equal(historic.title, book.title);
        assert.ok(historic.returned_on);
        assert.equal((await request('/books/book-8', 'PATCH', book, admin)).status, 404);
        assert.equal((await request('/books/book-8', 'DELETE', undefined, admin)).status, 404);
        assert.equal(
          (
            await request(
              '/loans',
              'POST',
              {
                user_id: 'student-1',
                copy_id: 'copy-8-2',
                borrowed_on: today(),
                due_on: addDays(today(), 7),
              },
              admin,
            )
          ).status,
          404,
        );
        const fresh = await request(
          '/books',
          'POST',
          {
            code: 'DELETE-TEST',
            title: 'Sách kiểm thử mới',
            author: 'Tác giả',
            publisher: '',
            category: 'Kiểm thử',
            total: 2,
          },
          admin,
        );
        assert.equal(fresh.status, 201);
        assert.equal(fresh.data.total, 2);
        assert.equal(fresh.data.deleted_at, null);
      },
    );
    await t.test('archived records remain archived after restart and seed rerun', async () => {
      await new Promise<void>((resolve) => server.close(() => resolve()));
      instance.db.close();
      instance = createApp(options);
      assert.equal(seed(instance.db), false);
      server = instance.app.listen(0, '127.0.0.1');
      await once(server, 'listening');
      origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      assert.ok(
        !(await request('/users', 'GET', undefined, admin)).data.some(
          (u: any) => u.id === 'student-5',
        ),
      );
      assert.ok(
        !(await request('/books', 'GET', undefined, admin)).data.some(
          (b: any) => b.id === 'book-8',
        ),
      );
      assert.equal((await login('2251120005')).status, 401);
      assert.ok(instance.db.get('SELECT id FROM loans WHERE id=?', historicalLoan));
      assert.deepEqual(instance.db.all('PRAGMA foreign_key_check'), []);
    });
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    instance.db.close();
  }
});
