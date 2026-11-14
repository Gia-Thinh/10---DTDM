export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
const base = import.meta.env.VITE_API_BASE || '/api';
export async function api(path: string, method = 'GET', body?: unknown): Promise<any> {
  const response = await fetch(base + path, {
    method,
    credentials: 'include',
    headers: method === 'GET' ? {} : { 'Content-Type': 'application/json', 'X-SmartEdu': '1' },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data = await response.json().catch(() => ({ message: 'Không đọc được phản hồi máy chủ.' }));
  if (!response.ok) {
    if (response.status === 401 && path !== '/auth/login')
      window.dispatchEvent(new Event('session-expired'));
    throw new HttpError(response.status, data.message || 'Không thực hiện được thao tác.');
  }
  return data;
}
export const date = (value: string | null | undefined) =>
  value
    ? new Intl.DateTimeFormat('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      }).format(new Date(value.length === 10 ? value + 'T12:00:00Z' : value))
    : '—';
export const time = (value: string | null | undefined) =>
  value
    ? new Intl.DateTimeFormat('vi-VN', {
        timeZone: 'Asia/Ho_Chi_Minh',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(value))
    : '—';
export const today = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
export const offsetDate = (days: number, base = today()) =>
  new Date(Date.parse(base + 'T12:00:00Z') + days * 86400000).toISOString().slice(0, 10);
export const matches = (value: unknown, search: string) =>
  String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .toLowerCase()
    .includes(
      search
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/đ/g, 'd')
        .toLowerCase()
        .trim(),
    );
export async function fileData(file: File): Promise<string> {
  if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > 5 * 1024 * 1024)
    throw new Error('Vui lòng chọn ảnh JPG/PNG tối đa 5 MB.');
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Không đọc được ảnh.'));
    reader.readAsDataURL(file);
  });
}
