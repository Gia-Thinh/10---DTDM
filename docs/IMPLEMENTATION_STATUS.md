# Trạng thái triển khai SmartEdu

Ngày kiểm tra: 15/11/2026 (demo local); cập nhật 25–26/11/2026 cho phần AWS và 30/11/2026 cho kết quả nghiệm thu N1–N6. Bản demo local đã có source, database và kiểm tra thực tế. Bản AWS đã **deploy thành công** bằng pipeline Source → Deploy trên một EC2 `t3.micro` (xem mục dưới).

## Triển khai AWS — 25/11/2026

- Stack `smartedu-demo` ở `ap-southeast-2`: CodePipeline `smartedu-pipeline` (Source → Deploy), CodeDeploy application `smartedu-app`, group `smartedu-ec2-v2`.
- Instance AL2023 chạy Docker, build image ngay trên máy; container `smartedu` phục vụ cổng 80 → 3001; SQLite và uploads nằm trên volume EBS mount tại `/var/lib/smartedu`.
- Admin production tạo từ SSM `/smartedu/admin-email` và `/smartedu/admin-password`; **không chạy seed demo** trên AWS.
- Đang chạy **HTTP** trên public DNS vì tài khoản chưa được CloudFront xác minh (`EnableCloudFront=false`).
- Bằng chứng hiện có: pipeline và CodeDeploy báo xanh theo Console; userdata tạo instance mới cài được Docker + CodeDeploy agent 2.x.
- **Bằng chứng do phiên này thực hiện:** không có (môi trường agent không có AWS CLI/credentials). **Kết quả do nhóm báo cáo 30/11/2026:** N1–N6 đều đạt — health, đăng nhập Admin, lớp/sinh viên, điểm danh, thư viện và redeploy/Budgets. Ảnh chụp/log gốc do nhóm lưu trong thư mục nghiệm thu, không đính kèm repository; báo cáo Nhóm 10 ghi tóm tắt tại mục 4.6 và Phụ lục B. Checklist và điều kiện đạt vẫn nằm ở README mục "Nhiệm vụ nghiệm thu".

Kiểm tra bổ sung 19/11/2026: database còn nguyên và integrity ok; ban đầu cả frontend/API đều chưa chạy. Đã khởi động lại, health HTTP 200, đăng nhập Admin và dashboard hiển thị dữ liệu; chạy lại 7/7 test API qua. Ảnh lỗi đăng nhập sau đó cho thấy email khác tài khoản seed, đã hướng dẫn thông tin đúng tại README. Thêm START_SMARTEDU.cmd; server hiện được giữ chạy để người dùng kiểm tra, thay cho trạng thái đã dừng của phiên bàn giao 15/11.

## Bổ sung xóa người dùng và sách — 19/11/2026

- Đã thêm Xóa người dùng / Xóa sách ngay trong form chỉnh sửa, nút màu đỏ phía trái footer, hộp xác nhận riêng và phản hồi lỗi. Hủy xác nhận trở về form; xóa thành công đóng form và cập nhật danh sách/thống kê.
- API `DELETE /api/users/:id` và `DELETE /api/books/:id` chỉ dành cho Admin. Chặn tài khoản Admin, người dùng còn sách chưa trả, đầu sách còn bản đang được mượn. Lưu deleted_at/ẩn khỏi danh sách, giữ lịch sử, thu hồi session/gỡ phân lớp hiện tại của người dùng; bản sao của sách bị xóa chuyển retired.
- Migration 002 đã áp dụng vào database local sau sao lưu tại `.data/backups/before-delete-20261119-a33d4e91`. Dữ liệu demo vẫn 13 tài khoản, 8 đầu sách, 79 bản, 12 lượt mượn và 15 bản ghi điểm danh; integrity ok, không lỗi khóa ngoại.
- `tests/deletion.test.ts` kiểm tra xóa thành công, quyền/guard, phiên bị thu hồi, danh sách/thống kê, bảo toàn lịch sử/snapshot và không hồi sinh khi restart/seed. Toàn bộ bộ kiểm thử hiện **13/13 qua**; typecheck/lint/build qua.
- Browser đã kiểm tra nút/hộp xác nhận và thao tác Hủy ở cả hai form. Các ca thực thi DELETE chạy trên database test riêng; không xóa người dùng hoặc sách demo đang dùng. Ảnh: artifacts/delete-user-edit.jpg và artifacts/delete-book-edit.jpg.
- Chưa có giao diện khôi phục bản ghi đã xóa; email/MSSV/mã sách vẫn được giữ duy nhất vì gắn với lịch sử. Đây là giới hạn được ghi rõ trong README/SCHEMA.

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
| RDS PostgreSQL | SQLite giúp chạy ngay local; bản AWS vẫn dùng SQLite trên EBS | database.ts, services.ts, migrations | Driver/pool async, sửa SQL/transaction/migrations, migrate dữ liệu và integration test PostgreSQL |
| Cognito | Chưa yêu cầu auth cloud; session tự quản lý trong database | app.ts/domain.ts và provider mới | Token verification, ánh xạ profile/role, migration tài khoản, kiểm thử phân quyền |
| S3 thực tế | File vẫn lưu trên volume EBS của EC2 | storage.ts, upload routes, URL ảnh | Storage async, quyền/URL, chuyển ảnh cũ; kiểm thử upload/đọc ảnh sau deploy |
| Rollback và deploy nâng cao | Chưa cấu hình tự động rollback theo alarm | CodeDeploy deployment config, CloudWatch | Thêm alarm, deployment config có rollback và bài kiểm tra khi image mới lỗi |
| IaC/CI-CD demo | Đã deploy thật bằng Source → CodeDeploy, EC2 tự build Docker image (không dùng CodeBuild hay ECR); chi phí ~$13.6/tháng | `infra/cloudformation`, `appspec.yml`, `scripts/deploy` | Giữ pipeline hiện tại; nếu bật lại CodeBuild/ECR phải mở quota và kiểm tra lại hooks/health |
| Monitoring production | Chưa thuộc giai đoạn demo | CloudWatch/SNS mới | Log/metric/alarm tập trung; AWS Budgets/SNS đã có trong template nhưng chưa xác nhận hoạt động (nằm trong checklist nghiệm thu README) |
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
