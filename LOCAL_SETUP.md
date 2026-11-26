# SmartEdu

Website demo quản lý thư viện và điểm danh lớp học, giao diện tiếng Việt theo 13 ảnh desktop. Frontend, API và SQLite chạy local; bản demo cũng đã deploy trên AWS single-instance (xem README). Source mới trong thư mục này; hướng dẫn dưới đây dành cho máy local.

## Chạy nhanh trên Windows

Cần Node.js **24 trở lên** và npm. Đã kiểm tra với Node 24.15.0/npm 11.12.1. Không cần cài server database hoặc Docker.

```powershell
cd C:\Mon_Hoc\DienToanDamMay\web\SmartEdu
npm.cmd install
npm.cmd run setup
npm.cmd run dev
```

Mở **http://127.0.0.1:5173**. API tại http://127.0.0.1:3001; health check `/api/health`. Dùng cùng hostname `127.0.0.1` để cấu hình origin/cookie nhất quán. Nhấn Ctrl+C trong terminal đang chạy để dừng ứng dụng.

Để mở nhanh trên Windows, nhấp đúp [START_SMARTEDU.cmd](START_SMARTEDU.cmd). File này chuyển đến đúng thư mục và chạy cả frontend lẫn API bằng `npm run dev`. **Giữ cửa sổ chạy mở trong lúc dùng web**; nếu đóng cửa sổ hoặc tắt máy, cần chạy lại trước khi mở link. Nếu đã có server chạy, dùng link hiện tại thay vì mở thêm một bản.

Nếu web không vào được hoặc không tải dữ liệu: xác nhận terminal có cả dòng Vite/5173 và SmartEdu API/3001, rồi mở `http://127.0.0.1:5173/api/health` để kiểm tra. Kết quả bình thường là JSON có `status: "ok"`, `database: true`. Chỉ mở file HTML, chạy Live Server hoặc chỉ chạy `dev:web` sẽ không khởi động API. Database vẫn được lưu khi đóng server; không cần xóa hay seed lại để xử lý lỗi kết nối.

Dependencies và database đã được tạo trong phiên triển khai hiện tại. Lần chạy kế tiếp chỉ cần `npm.cmd run dev`. `npm.cmd run setup` có thể chạy lại: migrations chỉ chạy phần mới, seed đã có sẽ giữ nguyên dữ liệu.

## Tài khoản demo local

| Vai trò | Email hoặc mã sinh viên | Mật khẩu |
| --- | --- | --- |
| Admin | `admin@smartedu.local` | `SmartEdu@123` |
| Nguyễn Minh Anh | `minhanh@example.com` hoặc `2251120001` | `SmartEdu@123` |
| Trần Hoàng Nam | `hoangnam@example.com` hoặc `2251120002` | `SmartEdu@123` |

Các tài khoản này chỉ dành cho dữ liệu demo local. Sinh viên có thể tự đăng ký; backend luôn gán quyền Sinh viên, chưa tự thuộc lớp nào. Tạo Admin ban đầu bằng seed trong `db/seed.ts`; chưa có trang cấp quyền Admin. Khi chuyển production, thay quy trình cấp tài khoản và không chạy seed demo.

## Đã có

- Đăng ký, đăng nhập, ghi nhớ đăng nhập, đăng xuất, session lưu database và phân quyền API/route.
- Quản lý người dùng, lớp và phân lớp nhiều–nhiều; sĩ số thực tế và danh sách tham dự chốt theo buổi.
- Tạo buổi, mở/đóng, Sinh viên điểm danh một lần, Admin sửa kết quả có audit; dữ liệu cập nhật định kỳ và sau thao tác.
- Quản lý đầu sách/bản sách/bìa, tìm/lọc/phân trang, thư viện dạng lưới cho Sinh viên.
- Mượn/trả tại quầy, tồn kho nhất quán, sách cá nhân/lịch sử, gửi và duyệt/từ chối gia hạn.
- Hồ sơ và trang cài đặt riêng, cập nhật avatar JPG/PNG local, dashboard tính từ dữ liệu thật.
- Trong form Chỉnh sửa người dùng/sách có nút Xóa màu đỏ và hộp xác nhận riêng. Chỉ Admin được xóa; người dùng còn sách chưa trả hoặc đầu sách còn bản đang mượn sẽ bị chặn.

Xóa sẽ gỡ khỏi danh sách quản lý/thư viện, giữ nguyên lịch sử mượn/trả và điểm danh. Người dùng bị xóa không thể đăng nhập và được gỡ khỏi phân lớp hiện tại; danh sách tham dự các buổi đã mở không bị đổi. Email/MSSV/mã sách vẫn được giữ để bảo toàn lịch sử, chưa có giao diện khôi phục hoặc tái sử dụng các mã này. Thay đổi được áp dụng bằng migration `002_archive_users_books.sql`, không cần reset database.

Phần hoãn và giới hạn được liệt kê tại [IMPLEMENTATION_STATUS](docs/IMPLEMENTATION_STATUS.md). Quên mật khẩu, email, thông báo và mobile chưa triển khai; bản AWS dùng EC2 + SQLite, chưa tích hợp Cognito/S3/RDS.

## Cấu hình

Ứng dụng chạy với giá trị mặc định ngay khi chưa có `.env`. Khi cần tùy chỉnh, sao chép `.env.example` thành `.env` và chỉnh các biến. Không ghi đè `.env` đang có.

| Biến | Mặc định | Ý nghĩa |
| --- | --- | --- |
| `HOST` / `PORT` | `127.0.0.1` / `3001` | API và server phục vụ bản build |
| `APP_ORIGIN` | `http://127.0.0.1:5173` | Origin frontend được cho phép gửi thay đổi |
| `DATABASE_PATH` | `.data/smartedu.sqlite` | Đường dẫn file SQLite, tính từ thư mục dự án |
| `UPLOAD_DIR` | `.data/uploads` | Ảnh đại diện/bìa tải lên |
| `COOKIE_SECURE` | `false` | Local HTTP; phải dùng `true` khi cấu hình HTTPS trên cloud |
| `NEAR_DUE_DAYS` | `3` | Ngưỡng gần hạn; ngày đến hạn vẫn chưa quá hạn |
| `VITE_API_BASE` | `/api` | Địa chỉ API của frontend, áp dụng khi dev/build |
| `API_PROXY_TARGET` | `http://127.0.0.1:3001` | Đích proxy API/uploads khi chạy Vite |

Vite cố định port 5173 và báo lỗi nếu port đã dùng. Nếu đổi port API, đổi cả `API_PROXY_TARGET`. Biến `VITE_*` được nhúng lúc build; không đặt secret trong chúng. Backend tự đọc `.env` khi khởi động; đổi cấu hình cần khởi động lại.

## Lệnh phát triển và kiểm tra

| Lệnh | Tác dụng |
| --- | --- |
| `npm.cmd run setup` | Migrate và seed database |
| `npm.cmd run db:migrate` | Chạy migrations chưa áp dụng |
| `npm.cmd run db:seed` | Tạo dữ liệu mẫu một lần, không ghi đè |
| `npm.cmd run dev` | Chạy API 3001 và frontend 5173 cùng lúc |
| `npm.cmd run dev:api` | API có theo dõi thay đổi source; dùng riêng khi cần |
| `npm.cmd run dev:web` | Chạy riêng Vite; dùng cùng dev:api ở terminal khác |
| `npm.cmd run typecheck` | Kiểm tra TypeScript frontend/backend/tests |
| `npm.cmd run lint` | ESLint |
| `npm.cmd test` | Kiểm thử HTTP API với database riêng trong `.test-data` |
| `npm.cmd run format` | Định dạng source bằng Prettier |
| `npm.cmd run build` | Biên dịch API và build frontend |
| `npm.cmd start` | Phục vụ bản build và API cùng tại http://127.0.0.1:3001 |

Chạy `npm.cmd run build` trước `npm.cmd start`. Dừng dev API trước khi start bản build để tránh trùng port 3001. Khi dùng launcher `dev`, frontend có HMR; thay đổi backend cần dừng/chạy lại, hoặc dùng `dev:api` và `dev:web` ở hai terminal. Tests cần quyền kết nối HTTP loopback; lỗi EACCES trong sandbox không phải kết quả kiểm tra nghiệp vụ.

## Dữ liệu demo và lưu bền vững

Seed ban đầu gồm 1 Admin, 12 Sinh viên, 3 lớp, 3 buổi có trạng thái khác nhau, 8 đầu sách/79 bản, 12 lượt mượn (9 đang mượn, 3 đã trả), 1 yêu cầu gia hạn chờ duyệt. Số liệu UI được tính thật và có thể thay đổi khi thao tác. Ngày của seed được tính tương đối theo ngày tạo lần đầu.

Minh Anh đã được điểm danh buổi CNTT01/Buổi 03 trong quá trình kiểm tra trình duyệt; tại thời điểm bàn giao buổi này có 9/12 người đã điểm danh. Để demo lại một lần điểm danh mới, tạo buổi mới theo [DEMO_GUIDE](docs/DEMO_GUIDE.md), hoặc dùng sinh viên chưa điểm danh. Seed lại không xóa kết quả này.

File database cùng WAL/SHM (khi có) và uploads nằm trong `.data`, được gitignore. Khi sao lưu thủ công, dừng server rồi sao chép cả `.data`; khi server đã dừng đúng, SQLite đóng/WAL được xử lý. Chưa có công cụ backup tự động.

Muốn một bộ demo mới theo ngày hiện tại mà vẫn giữ database cũ, dừng server và dùng một tên file database **chưa tồn tại**, ví dụ trong PowerShell mới:

```powershell
$env:DATABASE_PATH = '.data/demo-moi.sqlite'
npm.cmd run setup
npm.cmd run dev
```

Không có lệnh tự động xóa/reset database. Chưa nên xóa `.data` nếu còn dữ liệu muốn giữ.

## Cấu trúc source

```text
apps/api/           config, HTTP routes/auth, domain, services, database, storage
apps/web/           API client, components, router, pages, CSS
db/migrations/      schema SQL có phiên bản
db/seed.ts          dữ liệu demo tái chạy an toàn
public/assets/     logo, avatar và 8 bìa SVG tự tạo
tests/             kiểm thử API/transaction/phân quyền/lưu bền vững
scripts/           launcher phát triển
docs/              hướng dẫn demo, schema, AWS, tình trạng triển khai
dist/              kết quả build (tự tạo, không commit)
.data/             database và uploads local (không commit)
```

Đọc [SCHEMA](docs/SCHEMA.md), [AWS_MIGRATION](docs/AWS_MIGRATION.md) và [IMPLEMENTATION_STATUS](docs/IMPLEMENTATION_STATUS.md) để tiếp tục mở rộng. Khi nối lại một phiên làm việc, đọc AGENTS, PROGRESS và TODO trước; cập nhật checkpoint sau mỗi phần hoàn thành.
