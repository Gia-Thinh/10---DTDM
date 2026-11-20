import { randomUUID } from 'node:crypto';
import { Store } from '../apps/api/database.js';
import { config } from '../apps/api/config.js';
import { hashPassword, now } from '../apps/api/domain.js';

const email = process.env.SMARTEDU_ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.SMARTEDU_ADMIN_PASSWORD;
const name = process.env.SMARTEDU_ADMIN_NAME?.trim() || 'Quản trị viên';
const phone = process.env.SMARTEDU_ADMIN_PHONE?.trim() || '0900000000';

if (!email || !password || password.length < 8) {
  console.error('Set SMARTEDU_ADMIN_EMAIL và SMARTEDU_ADMIN_PASSWORD (tối thiểu 8 ký tự).');
  process.exit(1);
}

const store = new Store(config.databasePath);
store.migrate();

if (store.get('SELECT id FROM users WHERE email=?', email)) {
  console.log('Admin với email này đã tồn tại; giữ nguyên tài khoản hiện có.');
} else {
  store.run(
    'INSERT INTO users(id,role,name,reader_code,email,phone,password_hash,created_at) VALUES (?,?,?,?,?,?,?,?)',
    randomUUID(),
    'admin',
    name,
    `ADMIN-${randomUUID().slice(0, 8).toUpperCase()}`,
    email,
    phone,
    hashPassword(password),
    now(),
  );
  console.log(`Đã tạo tài khoản Admin: ${email}`);
}

store.close();
