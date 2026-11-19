# Tiến độ SmartEdu

Cập nhật: 19/11/2026 — giờ Việt Nam.

## G03 — Xác nhận liên kết và đồng bộ GitHub

- Yêu cầu ngày 19/11/2026: liên kết dự án SmartEdu với GitHub để dùng Push/Sync Changes từ VS Code.
- Remote `origin` trỏ tới `https://github.com/Gia-Thinh/10---DTDM.git`; nhánh local `main` đã theo dõi `origin/main` qua cấu hình remote origin và merge refs/heads/main.
- Khi bắt đầu kiểm tra, working tree sạch; `git ls-remote --heads origin main` xác nhận GitHub đã có merge commit `2fa42629bdae261b0c4bc1dab4d0bb05af055b53`, khớp HEAD local. G02 đã được đẩy lên trước tác vụ này, không còn phân kỳ lịch sử.
- README GitHub và code local đã được giữ trong merge G02; hướng dẫn local mới nhất ở LOCAL_SETUP.md. Chỉ cập nhật PROGRESS.md/TODO.md trong tác vụ xác nhận liên kết; không thay đổi ứng dụng, database hoặc cấu hình server.
- G03 hoàn thành: các lần sau lưu file, Commit rồi Push/Sync Changes trên nhánh main. Không cần Publish Branch lại cho nhánh này. Dùng `git status -sb` để kiểm tra trạng thái trước khi đồng bộ.

## G02 — Giữ README GitHub và cập nhật mã nguồn local

- Yêu cầu ngày 19/11/2026: giữ nguyên README trên GitHub, giữ các thay đổi mới nhất trên máy khi gộp `origin/main` vào `main`.
- README.md lấy nguyên blob từ commit GitHub `9c5b3b8`; hướng dẫn local mới nhất từ README ở local `22c5bc3` được lưu tại LOCAL_SETUP.md. Giữ tiến độ 13/13 test và chức năng xóa người dùng/sách của bản local.
- Đã sao lưu các file tài liệu trước khi xử lý tại `.data/backups/git-merge-2026-11-19T15-14-54-542Z`; thư mục này được Git bỏ qua.
- Kiểm tra đạt: không còn file xung đột hoặc dấu xung đột trong Markdown; blob README khớp MERGE_HEAD, blob LOCAL_SETUP khớp README của HEAD local; chỉ bảy file tài liệu thay đổi so với local. Mã nguồn ứng dụng và .gitignore giữ nguyên; `git diff --cached --check` qua, dữ liệu runtime không được track.
- Gộp thay đổi bằng merge commit tại máy `2fa4262`; tại thời điểm hoàn tất G02 chưa push. G03 sau đó đã xác nhận commit có trên GitHub và liên kết nhánh thành công. Không chạy lại test ứng dụng trong tác vụ này vì không thay đổi mã nguồn.

## G01 — Đưa mã nguồn lên GitHub

- Yêu cầu ngày 15/11/2026: làm trên nhánh `Web` trước, giữ nguyên `README.md` từ GitHub và dùng `.gitignore` của SmartEdu local.
- Đã gộp hai lịch sử độc lập: local `edc4cd5` và GitHub main `a46e832`, tạo merge commit `48ca33c` trên Web. Merge trên main đã hủy; main local vẫn ở `edc4cd5`.
- Hướng dẫn chạy local và tài khoản demo được giữ tại `LOCAL_SETUP.md`; README gốc của GitHub mô tả định hướng cloud, không phải trạng thái triển khai hiện tại.
- File thay đổi: README.md, LOCAL_SETUP.md, AGENTS.md, PROGRESS.md, TODO.md, docs/DEMO_GUIDE.md và docs/IMPLEMENTATION_STATUS.md. Giữ nguyên .gitignore local và mã nguồn ứng dụng.
- Đã push Web lên `https://github.com/Gia-Thinh/10---DTDM`; `git ls-remote` xác nhận Web ở `48ca33c`, main vẫn `a46e832`, BE và FE vẫn `d1a581c`. Web đã theo dõi origin/Web.
- Kiểm tra đạt: không còn xung đột; README khớp blob origin/main; gitignore khớp bản local; LOCAL_SETUP khớp README local ban đầu; mã nguồn ứng dụng không thay đổi; `git diff --check` đạt; node_modules/dist/.env/.data/.test-data/artifacts/log được bỏ qua và không có trong file đã track.
- G01 hoàn thành. Bước tiếp theo: xem nhánh Web trên GitHub và chạy demo theo LOCAL_SETUP.md; chỉ cập nhật main khi người dùng yêu cầu.
- Dữ liệu local vẫn ở `.data`; không chạy server, migrate, seed hoặc kiểm thử nghiệp vụ trong tác vụ Git này.

## Checkpoint hiện tại

- Bản demo local T01–T14 và D04–D06 đã hoàn thành. Đã thêm xóa người dùng/sách trong form chỉnh sửa, có xác nhận, kiểm tra quyền/phiếu mượn và giữ lịch sử. Migration 002 đã áp dụng; 13/13 API test, typecheck/lint/build và kiểm tra UI đã qua.
- Source tại `C:\Mon_Hoc\DienToanDamMay\web\SmartEdu`; database đã tạo tại `.data/smartedu.sqlite`, ảnh tải lên tại `.data/uploads`.
- Ngày 19/11 đã khởi động lại frontend/API với chức năng xóa mới bằng `npm.cmd run dev`. Phiên exec hiện tại: 41504, thư mục SmartEdu, frontend 5173/API 3001. Phiên 60741 cũ đã dừng khi áp dụng migration. Giữ server chạy trong lúc người dùng test; phiên tiếp theo phải kiểm tra lại port/process trước khi chạy thêm.
- Mở lại: đứng tại thư mục SmartEdu, chạy `npm.cmd run dev`; frontend `http://127.0.0.1:5173`, API `http://127.0.0.1:3001`. Hoặc `npm.cmd start` để dùng bản build cùng origin port 3001.
- Tài khoản demo: xem LOCAL_SETUP.md; không ghi mật khẩu/secret trong checkpoint.
- Kết quả mới nhất: typecheck, lint, build và 13/13 API test đã qua; database integrity ok, không lỗi khóa ngoại. UI đã kiểm tra nút xóa/xác nhận/Hủy ở hai form; không xóa dữ liệu demo qua UI.
- Bước tiếp theo: người dùng chạy DEMO_GUIDE, agent sửa lỗi/phản hồi cụ thể nếu có. Công việc kiểm thử bổ sung và bảo trì không chặn demo nằm ở N01–N04 trong TODO.
- Phần hoãn: quên mật khẩu/email/thông báo/mobile/AWS và các mục chi tiết trong docs/IMPLEMENTATION_STATUS.md. Không coi các mục hoãn là đã code.

## Kiểm tra lỗi không hiển thị dữ liệu — 19/11/2026

- Khi bắt đầu, cả 5173 và 3001 trả ECONNREFUSED; không có dịch vụ đang phục vụ web. Database vẫn có 1 Admin, 12 Sinh viên, 8 đầu sách và 12 lượt mượn; integrity_check=ok.
- Khởi động lại `npm.cmd run dev`; health qua cả frontend proxy và API trả HTTP 200 với status ok/database true. Đăng nhập Admin trong browser thành công, dashboard hiển thị 8 đầu sách, 79 bản, 12 Sinh viên, 9 lượt đang mượn; số quá hạn thay đổi đúng theo ngày hiện tại.
- Người dùng gửi ảnh lỗi đăng nhập: email đang điền khác tài khoản seed Admin. Đã hướng dẫn dùng tài khoản chính xác trong LOCAL_SETUP.md; không thay đổi mật khẩu, quyền hoặc tạo thêm Admin.
- Chạy lại `npm.cmd test`: 7/7 qua, dùng database test riêng. Không reset hoặc seed lại database demo.
- Thêm `START_SMARTEDU.cmd` để mở cả frontend/API từ đúng thư mục và cập nhật README cách giữ terminal mở, kiểm tra health. Không thay đổi mã nghiệp vụ trong lượt xử lý này.
- Phiên xử lý lỗi 60741 sau đó đã dừng để cập nhật tính năng xóa; server đang chạy bằng phiên 41504. Cần dừng phiên hiện tại khi người dùng đã test xong hoặc yêu cầu dừng; không khởi chạy thêm server cùng port.

## Bổ sung xóa — 19/11/2026

- Source: db/migrations/002_archive_users_books.sql; services.ts/app.ts/seed.ts; common.tsx/admin.tsx/library.tsx/styles.css; tests/deletion.test.ts.
- Admin xóa trong form chỉnh sửa; có xác nhận riêng, lỗi inline, Hủy không gửi DELETE, thành công invalidate dữ liệu/đóng form. Xóa khỏi danh sách bằng deleted_at, không xóa vật lý lịch sử.
- Chặn xóa Admin hoặc người dùng/sách còn phiếu mượn chưa trả; xóa người dùng hủy session/gỡ enrollments, giữ roster/attendance/audit/loans. Xóa đầu sách retired các bản và giữ lịch sử đã trả. Chặn đăng nhập/sửa/phân lớp/mượn mới với bản ghi đã xóa; chưa có khôi phục/reuse email/MSSV/mã sách.
- Đã sao lưu database trước migration: `.data/backups/before-delete-20261119-a33d4e91`. Sau nâng cấp giữ nguyên counts: users=13, books=8, copies=79, loans=12, attendance=15; integrity_check ok/foreign_key_check rỗng. Không chạy lại seed demo hoặc xóa bản ghi demo.
- Test mới dùng database riêng; toàn bộ npm test 13/13 qua, typecheck/lint/build exit 0. Browser kiểm tra hai nút xóa, hộp xác nhận và Hủy trở về form, console không có error. Chưa thực thi DELETE bằng browser trên dữ liệu demo; ca thành công/bị chặn đã được kiểm tra bằng API test.
- Ảnh đã lưu: artifacts/delete-user-edit.jpg, artifacts/delete-book-edit.jpg. README, AGENTS, SCHEMA và IMPLEMENTATION_STATUS đã cập nhật quy tắc mới.

## Khi nối lại phiên làm việc

1. Đọc AGENTS.md, file này và TODO.md; đối chiếu source/DB thay vì chỉ dựa vào ô hoàn thành.
2. Đọc LOCAL_SETUP.md để biết lệnh và tài khoản, docs/IMPLEMENTATION_STATUS.md để biết giới hạn, docs/DEMO_GUIDE.md để trình bày và docs/AWS_MIGRATION.md nếu được yêu cầu làm cloud. README.md được giữ theo bản GitHub theo yêu cầu người dùng.
3. Prompt gốc: ../Readme/SmartEdu_Prompt_Codex.md; nghiệp vụ: ../Readme/SmartEdu_Codex_Handoff.md; thiết kế: ../Readme/SmartEdu_13_prompt_giao_dien.md và 13 ảnh tại ../design.
4. Kiểm tra port/process còn sống trước khi khởi động mới; không reset hoặc seed ghi đè dữ liệu demo đang có.

## Quyết định đã chốt và kiến trúc thực tế

| Nội dung | Trạng thái |
| --- | --- |
| Source | Tạo mới tại SmartEdu, không clone repository cũ |
| Mục tiêu | Local để test/demo, kiến trúc hướng AWS; chưa deploy cloud |
| Frontend | React 19.3.1, Vite 7.3.8, TypeScript 5.9.3, React Query, React Router, CSS riêng theo ảnh, Lucide, font Be Vietnam Pro local |
| Backend | Express 5.3.0, TypeScript; Node 24.15.0; scrypt password, cookie HttpOnly, token hash/session database |
| Database | SQLite runtime 3.51.3 qua node:sqlite; migrations/seed tại db, SQL/transaction adapter tại apps/api/database.ts |
| Storage | LocalFileStorage tại apps/api/storage.ts; JPG/PNG, tối đa 5 MB |
| Thư mục | apps/web, apps/api, db, public/assets, tests, scripts, docs; runtime .data, tests .test-data, build dist |
| Vai trò | Admin và Sinh viên; tự đăng ký chỉ là Sinh viên |
| Điểm danh | Bấm nút theo lớp/buổi đang mở; snapshot danh sách, unique constraint, audit khi Admin sửa |
| Thư viện | Từng bản sách riêng; Admin mượn/trả tại quầy; Sinh viên gửi gia hạn, Admin duyệt/từ chối |
| Giao diện | Theo 13 ảnh desktop; không mobile; số liệu từ DB thay vì con số minh họa |
| Đồng bộ | Invalidate sau thao tác và polling 15 giây, chưa WebSocket/SSE |

Version chính xác của mọi dependency được lưu trong package-lock.json. npm 11.12.1 đã được dùng để cài. npm có cảnh báo ESLint 9 hết hỗ trợ; đã ghi TODO bảo trì, lint hiện qua.

## Các phần đã hoàn thành

| Công việc | Kết quả và vị trí chính |
| --- | --- |
| D01–D03 | Đọc đủ sáu Markdown ban đầu/13 ảnh, chốt yêu cầu, prompt và ba file theo dõi |
| T01–T02 | Kiểm tra môi trường, chọn stack, package/lockfile/scripts, frontend/API chạy dev và bản build |
| T03 | db/migrations/001_initial.sql, db/seed.ts, db/cli.ts; database local thật, seed không ghi đè |
| T04 | Đăng ký/đăng nhập/đăng xuất/nhớ phiên, phân quyền API và route; auth.tsx/main.tsx, app.ts/domain.ts |
| T05 | Layout desktop, component chung, các trạng thái UI, logo/avatar/8 bìa SVG; common.tsx/styles.css/public/assets |
| T06 | Người dùng, tạo/sửa lớp, phân/gỡ lớp; pages/admin.tsx, app.ts/services.ts |
| T07 | Buổi/mở/đóng/điểm danh/sửa/audit/snapshot; pages/attendance.tsx, services.ts |
| T08 | Sách/bản sách/bìa/tìm/lọc/phân trang, thư viện Sinh viên; pages/library.tsx, services.ts/storage.ts |
| T09–T10 | Mượn/trả, tồn kho, lịch sử, yêu cầu và quyết định gia hạn; services.ts/library.tsx |
| T11 | Hồ sơ và trang cài đặt riêng, avatar local, đồng bộ tên/avatar; pages/profile.tsx |
| T12 | Dashboard/biểu đồ/số đếm từ DB; pages/admin.tsx và /api/dashboard |
| T13 | API integration + typecheck/lint/build, browser smoke test desktop, kiểm tra bản build và DB |
| T14 | README, DEMO_GUIDE, SCHEMA, AWS_MIGRATION, IMPLEMENTATION_STATUS và checkpoint/TODO |

## Dữ liệu tại thời điểm bàn giao

- Migration: 001_initial.sql. Seed marker: demo-v1; ngày seed theo mốc tạo lần đầu, không tự dịch ngày khi chạy lại.
- 1 Admin, 12 Sinh viên, 3 lớp, 3 buổi, 8 đầu sách/79 bản, 12 lượt mượn (9 chưa trả/3 đã trả), 1 yêu cầu gia hạn pending.
- Browser QA đã dùng Minh Anh bấm điểm danh tại CNTT01/Buổi 03. Buổi này hiện 9/12 đã điểm danh; dữ liệu giữ nguyên sau restart. CNTT03 có 6 người đã điểm danh.
- Browser đã lưu lại form lớp và hồ sơ với giá trị hiện có để kiểm tra thao tác, không xóa dữ liệu.
- Khi demo lần điểm danh mới, tạo buổi mới theo DEMO_GUIDE hoặc dùng Sinh viên chưa điểm danh. Seed lại không xóa kết quả đã có.
- Không có cơ chế reset database tự động; LOCAL_SETUP.md hướng dẫn chọn một DATABASE_PATH mới để có bộ demo mới mà vẫn giữ database cũ.

## Kiểm tra đã chạy và bằng chứng

| Kiểm tra | Kết quả |
| --- | --- |
| npm run setup | Qua, database và seed đã tạo |
| npm run db:seed lần hai | Qua, báo seed tồn tại và giữ nguyên dữ liệu |
| npm run typecheck | Exit 0 cho frontend/backend/tests |
| npm run lint | Exit 0 |
| npm run build | Exit 0, dist/web và dist/api |
| npm test | 7/7 qua; database riêng .test-data, không sửa database demo |
| PRAGMA integrity_check / foreign_key_check | ok / không có lỗi |
| Browser dev | Mở 13 màn hình + đăng ký; hai vai trò, lưu lớp/hồ sơ, tìm sách không dấu, điểm danh rồi refresh, Admin thấy 9/12 |
| Browser bản build | npm start port 3001; SPA deep link /admin, session/dữ liệu cũ còn, không ảnh hỏng hoặc tràn ngang tại viewport đã kiểm tra |
| Console browser cuối | Không có error/warn trong các tab kiểm tra cuối |
| Tài liệu/tài nguyên cuối | 8 Markdown có liên kết hợp lệ, 11 SVG hợp lệ, 2 ảnh chụp đã lưu; T01–T14 được đồng bộ trong TODO |

Test API tập trung vào auth/role, lớp và snapshot, điểm danh lặp/đồng thời/buổi đóng/audit, mượn trùng bản/tồn kho, gia hạn chéo tài khoản/pending/duyệt/từ chối, profile/file sai/CSRF/seed và dữ liệu/session qua restart.

Ảnh chụp: artifacts/student-library.jpg và artifacts/admin-dashboard.jpg. Kiểm tra desktop đã dùng viewport 1440×1024 và cửa sổ 1280px; chưa nghiệm thu mobile hoặc visual regression tự động. Chưa kiểm tra upload file hợp lệ bằng browser, tải lớn hoặc nhiều instance; xem tài liệu trạng thái.

Sandbox chặn registry và HTTP loopback: cài npm/test/server đã chạy qua quyền thực thi được duyệt. Lỗi placeholder seed ở lần setup đầu đã sửa; transaction rollback trước khi seed lại. Lúc định dạng source, Vite restart làm tab QA cũ mất kết nối tạm thời; mở tab mới đã phục hồi và xác nhận app bình thường.

## Phần chưa làm và công việc mở rộng

Liệt kê đầy đủ tại docs/IMPLEMENTATION_STATUS.md, bao gồm hiện trạng, file tích hợp nếu có, phụ thuộc và cách kiểm tra khi bổ sung. Chưa có code quên/đặt lại mật khẩu, email/verification, thông báo, mobile, AWS hosting/RDS/Cognito/S3, IaC/CI/CD/monitoring, backup tự động, đặt trước/tiền phạt/AI/xuất báo cáo/đăng nhập xã hội.

Nghiệp vụ demo chính đã có. Các phần kiểm thử chưa bao phủ hết và TODO bảo trì vẫn được ghi riêng, không báo là production-ready hoặc đã triển khai AWS.

## Nhật ký các mốc triển khai

| Ngày | Mốc | Kết quả |
| --- | --- | --- |
| 15/11/2026 | Chuẩn bị | Prompt, yêu cầu, 13 ảnh và AGENTS/PROGRESS/TODO |
| 15/11/2026 | T01–T03 | Chọn/cài stack, schema/migrations/seed và database local |
| 15/11/2026 | API | Auth, nghiệp vụ, constraints; 7/7 integration test |
| 15/11/2026 | UI T04–T12 | 13 màn hình + đăng ký và form phụ, SVG local, CSS theo ảnh |
| 15/11/2026 | T13 | Typecheck/lint/build/test, browser hai vai trò, restart/bản build, integrity DB |
| 15/11/2026 | T14 | Tài liệu bàn giao, phần hoãn, hướng AWS và checkpoint hoàn thành demo |
| 19/11/2026 | R01–R03 | Khởi động lại server, xác nhận dữ liệu/health/login, 7/7 test qua; thêm launcher Windows và xác định email đăng nhập trong ảnh không khớp seed |
| 19/11/2026 | D04–D06 | Thêm xóa tại form chỉnh sửa, migration 002, bảo toàn lịch sử, backup DB, 13/13 test và build/typecheck/lint qua; kiểm tra UI, server mới phiên 41504 |


