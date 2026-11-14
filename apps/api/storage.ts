import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fail, id } from './domain.js';

export interface FileStorage {
  saveImage(base64: string): string;
}
export class LocalFileStorage implements FileStorage {
  constructor(public directory: string) {
    mkdirSync(directory, { recursive: true });
  }
  saveImage(data: string) {
    const match = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(data);
    if (!match) return fail(400, 'Chỉ chấp nhận ảnh JPG hoặc PNG.');
    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > 5 * 1024 * 1024)
      fail(400, 'Ảnh phải có dung lượng tối đa 5 MB.');
    const png = buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
    const jpeg = buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
    if ((match[1] === 'png' && !png) || (match[1] === 'jpeg' && !jpeg))
      fail(400, 'Nội dung ảnh không đúng định dạng JPG/PNG.');
    const filename = id() + (png ? '.png' : '.jpg');
    writeFileSync(join(this.directory, filename), buffer);
    return '/uploads/' + filename;
  }
}
