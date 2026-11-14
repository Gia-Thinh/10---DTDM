import { Store } from '../apps/api/database.js';
import { config } from '../apps/api/config.js';
import { seed } from './seed.js';
const store = new Store(config.databasePath);
store.migrate();
if (process.argv[2] === 'seed')
  console.log(
    seed(store) ? 'Đã tạo dữ liệu demo.' : 'Seed đã tồn tại; giữ nguyên dữ liệu hiện tại.',
  );
else console.log('Migrations đã cập nhật.');
console.log(`Database: ${config.databasePath}`);
store.close();
