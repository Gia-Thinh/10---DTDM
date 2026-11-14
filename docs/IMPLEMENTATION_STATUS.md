# Trạng thái triển khai SmartEdu

Ngày kiểm tra: 15/11/2026. Bản demo local đã có source, database và kiểm tra thực tế. Chưa triển khai hoặc kiểm thử trên AWS.

## Nghiệp vụ đã triển khai

| Chức năng | Source chính | Kết quả |
| --- | --- | --- |
| Đăng ký/đăng nhập/đăng xuất, ghi nhớ và session | apps/api/app.ts, domain.ts; apps/web/pages/auth.tsx | API test đã qua, đăng nhập/đăng xuất hai vai trò trên browser; đăng ký được kiểm tra bằng API |
| Phân quyền API/route và dữ liệu cá nhân | apps/api/app.ts, services.ts; apps/web/main.tsx | Test chặn quyền Admin, truy cập buổi chưa phân lớp, gia hạn của người khác và role tự gửi từ client |
| Người dùng/lớp/phân lớp nhiều–nhiều | apps/api/app.ts, services.ts; apps/web/pages/admin.tsx | Có tạo/sửa/tìm/lọc/phân trang và phân lớp; API kiểm tra membership/snapshot; browser lưu form lớp thành công |
| Tạo/mở/đóng buổi và điểm danh | apps/api/services.ts; apps/web/pages/attendance.tsx | Unique constraint, request lặp/đóng bị xử lý; browser Sinh viên điểm danh, refresh giữ kết quả, Admin lên 9/12 |
| Admin sửa điểm danh, audit, snapshot | services.ts, db/migrations/001_initial.sql | API test trước/sau, source admin, lịch sử giữ nguyên khi đổi phân lớp |
| Đầu sách, bản sách, bìa và thư viện | services.ts, storage.ts; apps/web/pages/library.tsx | Có tạo/sửa/xem, tăng/giảm bản an toàn; 8 bìa local, tìm không dấu/lọc/phân trang, giao diện list/grid |
| Mượn/trả, tồn kho và lịch sử | services.ts; pages/library.tsx | API test mượn trùng, trả lặp, quyền trả, tồn kho trước/sau và danh sách cá nhân |
| Yêu cầu gia hạn, duyệt/từ chối | services.ts; pages/library.tsx | API test ownership, pending trùng, duyệt đổi hạn, từ chối và chặn sách đã trả; browser mở form duyệt |
| Hồ sơ/trang cài đặt/avatar | app.ts, storage.ts; pages/profile.tsx | Browser lưu form và điều hướng đúng; API test bảo vệ mã/role, profile giữ sau restart, chặn file sai định dạng |
| Dashboard và thống kê | /api/dashboard; pages/admin.tsx | Dữ liệu thật từ database, biểu đồ và số đếm; browser bản dev/build hiển thị đúng, có 79 bản sách |
| Database/migrations/seed | db/, apps/api/database.ts | Setup và seed lặp đã qua; integrity_check=ok, foreign_key_check không có lỗi |

## 13 màn hình tham chiếu và màn hình bổ sung

Đã mở và đọc giao diện của 13 màn hình cùng trang đăng ký trên browser trong quá trình QA desktop; đối chiếu bố cục với ảnh/mô tả. Đã xem ảnh chụp đại diện đăng nhập, dashboard, người dùng, sách, thư viện và kết quả điểm danh. Đây là kiểm tra thủ công, chưa có visual regression tự động hoặc cam kết giống từng pixel.

| Trang | Route |
| --- | --- |
| Đăng nhập | /login |
| Admin tổng quan | /admin |
| Admin người dùng/lớp | /admin/users |
| Admin quản lý sách | /admin/books |
| Admin sách đang mượn/gia hạn | /admin/loans |
| Admin danh sách điểm danh | /admin/attendance |
| Admin chi tiết lớp/buổi | /admin/attendance/classes/:classId |
| Sinh viên khám phá sách | /student |
| Sinh viên sách cá nhân/lịch sử | /student/loans |
| Sinh viên hồ sơ | /student/profile |
| Sinh viên cài đặt hồ sơ | /student/profile/settings |
| Sinh viên các lớp đang học | /student/attendance |
| Sinh viên chi tiết buổi | /student/attendance/classes/:classId/sessions/:sessionId |
| Bổ sung: tự đăng ký | /register |

Form quản trị dùng modal, cài đặt hồ sơ là trang riêng. Bìa/logo là SVG tự tạo cùng chủ đề, không sao chép nguyên ảnh mockup. Số liệu seed nhỏ hơn ảnh và tính từ database. Bỏ liên kết quên mật khẩu; chuông chỉ trang trí, không có badge số hoặc tương tác giả.

## Những phần chủ động chưa làm

Các mục sau chưa có implementation. Không có file/API chức năng để sử dụng; các module ghi dưới đây chỉ là nơi sẽ tích hợp khi mở rộng.

| Phần chưa làm | Lý do | Nơi mở rộng | Cần bổ sung và kiểm tra |
| --- | --- | --- | --- |
| Quên/đặt lại mật khẩu | Người dùng chưa cần demo | app.ts, domain.ts, pages/auth.tsx | Token có hạn/dùng một lần, màn hình reset, đổi mật khẩu, hủy session; kiểm tra token hết hạn/dùng lại |
| Xác minh/gửi email và hộp thư test | Không muốn phụ thuộc email | Module email mới, auth/config | Chọn provider, template, retries, verification; kiểm tra thư thật và luồng lỗi trước khi báo đã gửi |
| Thông báo/chuông | Ưu tiên nghiệp vụ chính | Schema/API thông báo mới, topbar main.tsx | Định nghĩa sự kiện, read/unread, quyền và UI; kiểm tra người nhận đúng |
| Mobile/tablet | Chỉ yêu cầu desktop | apps/web/styles.css, layout/pages | Breakpoints/menu/table/form; kiểm tra nhiều kích thước và thao tác cảm ứng |
| Triển khai AWS | Giai đoạn local | docs/AWS_MIGRATION.md | Chọn hosting/domain/HTTPS/network/volume, đóng gói và kiểm tra deployment thực tế |
| RDS PostgreSQL | SQLite giúp chạy ngay local | database.ts, services.ts, migrations | Driver/pool async, sửa SQL/transaction/migrations, migrate dữ liệu và integration test PostgreSQL |
| Cognito | Chưa yêu cầu auth cloud | app.ts/domain.ts và provider mới | Token verification, ánh xạ profile/role, migration tài khoản, kiểm thử phân quyền |
| S3 thực tế | Đang lưu file local | storage.ts, upload routes, URL ảnh | Storage async, quyền/URL, chuyển ảnh cũ; kiểm thử upload/đọc ảnh sau deploy |
| IaC, CI/CD và monitoring production | Chưa thuộc giai đoạn hiện tại | Hạ tầng/workflow mới | Pipeline, quản lý secrets, log/metrics/alerts và rollback; kiểm tra trên môi trường chọn |
| Backup/restore tự động | Demo đang sao lưu thủ công | Database/storage tooling mới | Lịch sao lưu và bài kiểm tra phục hồi; hướng dẫn thủ công hiện ở LOCAL_SETUP.md |
| Đặt trước/tiền phạt/AI/xuất báo cáo/đăng nhập xã hội | Ngoài phạm vi đã chốt | Chưa có module | Chốt nghiệp vụ và nguồn dữ liệu trước khi thiết kế/code/test |

## Giới hạn và phần chưa kiểm thử đầy đủ

- Dữ liệu admin/books được tải theo quyền rồi tìm/lọc/phân trang ở client; phù hợp seed demo, chưa tối ưu cho tập dữ liệu lớn. Khi mở rộng cần API query/pagination phía server.
- Polling 15 giây và invalidate sau thao tác; chưa có WebSocket/SSE. Dashboard hiển thị tối đa hai buổi mở trong khối tóm tắt; danh sách đầy đủ ở Điểm danh.
- Upload có kiểm tra MIME, chữ ký JPG/PNG và 5 MB ở server/client, nhưng chưa resize/strip metadata/quét file. Chưa chạy thao tác upload file hợp lệ bằng browser trong phiên QA; đã kiểm tra API từ chối file sai.
- Chưa có bộ browser E2E/visual regression tự động, stress/load test, đa instance hoặc kiểm thử tất cả tổ hợp dữ liệu. Các test hiện có tập trung vào quy tắc nghiệp vụ có rủi ro.
- Không có mở lại buổi đã đóng, đổi mật khẩu, nâng quyền Admin trên UI hoặc reset database tự động. Tạo buổi mới, cấp Admin qua quy trình seed local, hoặc dùng file database mới theo LOCAL_SETUP.md.
- Lint dùng ESLint 9; npm có cảnh báo dòng phiên bản này đã hết hỗ trợ. Lint hiện chạy qua; cần nâng đồng bộ lint toolchain khi bảo trì dependency.
- SQLite dùng transaction đồng bộ và session database local; chưa phải cấu hình nhiều instance hoặc public production. Các thay đổi cụ thể khi lên AWS đã được liệt kê, không chỉ thay biến môi trường.

## Bằng chứng kiểm tra hiện có

- `npm run setup`, `npm run db:seed` lặp: thành công và giữ dữ liệu.
- `npm run typecheck`, `npm run lint`, `npm run build`: exit 0.
- `npm test`: 7/7 test qua, gồm 6 nhóm integration trong một bài kiểm tra tổng; tests chạy database riêng `.test-data`.
- Browser: hai vai trò, 13 màn hình + đăng ký, lưu lớp/hồ sơ, tìm sách không dấu, điểm danh/refresh và Admin thấy số đếm cập nhật. Console của các tab kiểm tra cuối không có error/warn.
- `npm start`: bản build phục vụ cả SPA deep link `/admin` và API tại port 3001; session và kết quả điểm danh vẫn còn sau khi dừng dev/khởi động bản build.
- Ảnh chụp local: `artifacts/student-library.jpg`, `artifacts/admin-dashboard.jpg` (thư mục artifacts không commit).
- Các server do phiên kiểm tra khởi động đã được dừng khi bàn giao. Dùng lệnh trong LOCAL_SETUP.md để mở lại.
