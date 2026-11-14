import { randomBytes, scryptSync, timingSafeEqual, createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';

export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export const fail = (status: number, message: string): never => {
  throw new AppError(status, message);
};
export const id = () => randomUUID();
export const now = () => new Date().toISOString();
export const today = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
export const addDays = (date: string, days: number) =>
  new Date(Date.parse(date + 'T12:00:00Z') + days * 86400000).toISOString().slice(0, 10);
export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày không hợp lệ')
  .refine(
    (v) => !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v,
    'Ngày không hợp lệ',
  );
export const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Giờ không hợp lệ');
export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`;
}
export function verifyPassword(password: string, hash: string) {
  const [salt, key] = hash.split(':');
  if (!salt || !key) return false;
  const expected = Buffer.from(key, 'hex');
  const actual = scryptSync(password, salt, 64);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}
export const tokenHash = (token: string) => createHash('sha256').update(token).digest('hex');
export const safeUserFields =
  'id,role,name,student_code,reader_code,email,phone,birth_date,address,avatar,active,created_at';
export const profileSchema = z.object({
  name: z.string().trim().min(2, 'Họ tên cần ít nhất 2 ký tự').max(100),
  email: z
    .email('Email không hợp lệ')
    .max(160)
    .transform((v) => v.toLowerCase()),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+()\s.-]{9,20}$/, 'Số điện thoại không hợp lệ'),
  birth_date: z.union([dateSchema, z.literal('')]).default(''),
  address: z.string().trim().max(300).default(''),
});
export const registerSchema = profileSchema.extend({
  student_code: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{4,24}$/, 'Mã sinh viên phải có 4–24 ký tự chữ hoặc số'),
  password: z.string().min(8, 'Mật khẩu cần ít nhất 8 ký tự').max(128),
});
export function loanState(due: string, returned: string | null, nearDays = 3) {
  const days = Math.round((Date.parse(due) - Date.parse(today())) / 86400000);
  return {
    state: returned ? 'returned' : days < 0 ? 'overdue' : days <= nearDays ? 'near' : 'normal',
    days,
  };
}
