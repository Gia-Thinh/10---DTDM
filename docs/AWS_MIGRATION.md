# Hướng triển khai AWS sau bản local

**Hiện trạng:** chưa tạo tài nguyên AWS, chưa có IaC/pipeline, chưa tích hợp Cognito, S3 hoặc RDS và chưa kiểm thử môi trường AWS. Tài liệu này là phương án tiếp tục từ source hiện có.

## Kiến trúc hiện tại và phương án đích

Frontend React/Vite gọi API bằng đường dẫn cấu hình. Express routes gọi services; SQLite adapter nằm ở `apps/api/database.ts`, file storage ở `apps/api/storage.ts`, auth HTTP/database session tại `apps/api/app.ts`. Cấu hình ở `apps/api/config.ts` và `.env.example`.

| Thành phần | Local hiện có | Hướng AWS |
| --- | --- | --- |
| Frontend | Vite 5173 hoặc dist/web được Express phục vụ | Giữ cùng server khi chuyển lần đầu; sau đó có thể tách static sang S3/CloudFront |
| API | Node 24 + Express, HTTP server | Đóng gói Node app cho EC2 hoặc container trên ECS; Lambda cần adapter và điều chỉnh riêng |
| Database | SQLite file + migrations + transaction đồng bộ | Một instance có thể dùng SQLite trên volume bền vững cho bước chuyển ban đầu; RDS PostgreSQL cần chuyển adapter/schema |
| File ảnh | LocalFileStorage, thư mục UPLOAD_DIR | S3 implementation của FileStorage; đổi URL và quyền truy cập phù hợp |
| Auth | Cookie HttpOnly, session hash lưu database | Có thể giữ auth khi DB đã chuyển; hoặc tích hợp Cognito sau khi thiết kế ánh xạ identity/profile |
| Cấu hình | Environment/.env local | Environment của runtime và cơ chế quản lý secrets; không đưa secret vào VITE_* |

Để giảm thay đổi ở lần triển khai đầu, có thể build và chạy cùng frontend/API trên một Node instance với volume dữ liệu bền vững. Đây vẫn là kiến trúc một instance; không dùng file SQLite cục bộ làm database chung cho nhiều container/instance.

## Đã chuẩn bị trong source

- API, nghiệp vụ, truy cập database và file storage có module riêng.
- Biến môi trường cho host/port/origin/database/storage/API base; frontend dùng `/api` mặc định.
- Build frontend/backend độc lập với dữ liệu runtime; `npm start` phục vụ API và SPA cùng origin.
- `/api/health`, migrations có phiên bản, seed không ghi đè, constraints và kiểm thử các transaction.
- Session lưu trong database thay vì memory của tiến trình; ảnh và database ngoài dist.

## Các bước triển khai tiếp theo

1. Chọn mô hình AWS và đọc tài liệu chính thức phù hợp lúc triển khai; xác định domain, HTTPS, mạng và nơi giữ dữ liệu. Chưa có cấu hình AWS nào trong repo đã sẵn sàng áp dụng nguyên trạng.
2. Đóng gói Node 24 với dependencies, `dist/api`, `dist/web` và `db/migrations`; đặt working directory là thư mục gốc ứng dụng. Lệnh build cần devDependencies; runtime chỉ cần production dependencies. Không đóng gói `.env`, `.data`, `.test-data` hoặc tài khoản seed demo vào image production.
3. Cấu hình `HOST=0.0.0.0` trong môi trường hosting, `PORT` phù hợp, origin domain thực tế và `COOKIE_SECURE=true` khi HTTPS. Nếu qua reverse proxy, cấu hình proxy/TLS/cookie theo hạ tầng thật, không bật tin cậy mọi proxy một cách tùy ý.
4. Cấp nơi lưu bền vững cho database/uploads nếu dùng mô hình một instance; thiết lập quyền file, sao lưu và phục hồi. Restart/redeploy không được xóa dữ liệu. Đã có đường dẫn cấu hình nhưng chưa có volume/backup AWS tự động.
5. Nếu tách frontend, ưu tiên một origin công khai với route `/api` và `/uploads` đến backend để giữ cách dùng cookie. Nếu dùng origin riêng cho API, phải triển khai CORS có allowlist/credentials và xem lại SameSite/CSRF/cookie; backend hiện chưa cung cấp mô hình cross-origin đó.
6. Nếu chuyển RDS: tạo migrations PostgreSQL tương ứng, thay DatabaseSync bằng driver/pool async, đổi placeholder `?` sang `$1...`, cập nhật Store/services/routes để await transaction và truy vấn. Kiểm tra kiểu boolean/integer, count, collation email/mã, partial unique indexes và xử lý conflict. Không thể chỉ đổi một biến môi trường.
7. Chuyển dữ liệu sau sao lưu: xuất users/classes/enrollments trước, rồi buổi/snapshot/attendance/audit, sách/bản/loans/renewals. Đối chiếu row counts, khóa ngoại, unique constraints, tồn kho và số đếm trước/sau. Quyết định có hủy toàn bộ auth_sessions khi chuyển hay giữ theo thời hạn.
8. Thay `LocalFileStorage` bằng S3 storage. Interface hiện đồng bộ; đổi sang async và await các routes upload. Chuyển dữ liệu ảnh cũ, cập nhật URL và cơ chế truy cập ảnh; không đặt AWS access keys trong frontend. Thay mount `/uploads` nếu dùng URL S3/CDN.
9. Nếu dùng Cognito, bỏ luồng mật khẩu local cho tài khoản chuyển đổi theo kế hoạch rõ ràng, xác minh token và ánh xạ subject với user/profile. Backend tiếp tục kiểm tra quyền tài nguyên; không tin role từ client. Cần thiết kế migration tài khoản, không tự coi hash scrypt local là mật khẩu có thể nhập thẳng vào provider.
10. Thêm IaC/CI/CD/monitoring khi hạ tầng đã chốt; chạy migrate trước khi mở traffic, tạo Admin bằng quy trình quản trị riêng, không chạy demo seed. Lưu secrets theo cơ chế hạ tầng, rà lại giới hạn request và chính sách bảo mật trước public access.

## Kiểm tra sau chuyển đổi

- Chạy build/typecheck/lint và tests với database adapter mới; test hiện tại nhắm SQLite, cần bổ sung bộ integration test PostgreSQL.
- Đăng nhập, phân quyền, điểm danh đồng thời, đóng buổi giữa lúc client đang mở trang, mượn trùng bản và gia hạn phải giữ ràng buộc.
- Restart/redeploy, kiểm tra database/ảnh/session theo kế hoạch và thử phục hồi backup.
- Kiểm tra HTTPS/cookie/origin/CSRF, SPA deep links, API routing và file ảnh.
- Nếu chạy nhiều instance, kiểm tra cạnh tranh transaction/pool, rate limiter dùng chung (hiện limiter trong memory), health checks và shutdown.

Không báo hoàn thành phần AWS cho đến khi đã triển khai và có bằng chứng kiểm tra trên môi trường thực tế.
