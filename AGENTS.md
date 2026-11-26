# Hướng dẫn làm việc với SmartEdu

## Phạm vi và nguồn yêu cầu

- Quyết định ngày 26/11/2026 (thay quyết định giữ README GitHub ngày 15/11/2026): README.md đã được viết lại để mô tả đúng bản demo local + AWS single-instance đã deploy, kèm nhiệm vụ nghiệm thu giao cho thành viên. README không còn mô tả kiến trúc serverless/QR/khuôn mặt dự kiến. Hướng dẫn chạy local và tài khoản demo vẫn nằm tại [LOCAL_SETUP.md](LOCAL_SETUP.md); đối chiếu PROGRESS và docs/IMPLEMENTATION_STATUS.md để biết chức năng thực tế.
- Thư mục dự án: `C:\Mon_Hoc\DienToanDamMay\web\SmartEdu`. Tạo mới dự án tại đây; không clone repository tham khảo cũ để tiếp tục phát triển.
- Prompt triển khai chính thức: [SmartEdu_Prompt_Codex.md](../Readme/SmartEdu_Prompt_Codex.md).
- Nghiệp vụ chi tiết: [SmartEdu_Codex_Handoff.md](../Readme/SmartEdu_Codex_Handoff.md).
- Mô tả thiết kế: [SmartEdu_13_prompt_giao_dien.md](../Readme/SmartEdu_13_prompt_giao_dien.md).
- Ảnh tham khảo: `../design`, gồm 13 ảnh trong thư mục gốc, `Admin` và `Users`. Ánh xạ theo nội dung, không suy luận số trang từ hậu tố tên ảnh.
- Khi có khác biệt về yêu cầu sản phẩm, ưu tiên quyết định mới nhất của người dùng, rồi prompt chính thức, bản bàn giao, mô tả thiết kế và ảnh. Các quyết định đã chốt tại đây thay thế hướng AWS bắt buộc và yêu cầu mobile trong tài liệu cũ.
- Không sửa tài liệu yêu cầu hoặc ảnh tham khảo để hợp thức hóa phần triển khai còn thiếu.

## Tiếp tục sau khi đổi phiên hoặc mất ngữ cảnh

1. Đọc file này, [PROGRESS.md](PROGRESS.md), rồi [TODO.md](TODO.md) trước khi làm việc trong dự án.
2. Đọc prompt chính thức và những phần đặc tả liên quan đến công việc sắp làm. Không yêu cầu người dùng nhắc lại các lựa chọn đã lưu.
3. Đối chiếu checkpoint với source thực tế, package scripts, migrations và thay đổi đang có. Tài liệu tiến độ có thể cũ; không đánh dấu hoàn thành chỉ vì một ô đã được tích.
4. Với yêu cầu triển khai website, tiếp tục từ bước kế tiếp đã ghi trong PROGRESS. Với yêu cầu chỉ chỉnh tài liệu, hoàn thành đúng phạm vi tài liệu.
5. Sau mỗi mốc công việc có ý nghĩa và trước khi kết thúc phiên, cập nhật cả PROGRESS và TODO. Không chờ đến khi gần hết ngữ cảnh mới ghi lại.
6. Checkpoint phải có: việc vừa hoàn thành, việc đang dở, file đã đổi, lệnh kiểm tra và kết quả, lỗi còn lại, bước tiếp theo cụ thể, quyết định kỹ thuật mới và vị trí dữ liệu local.
7. Nếu có server đang chạy, ghi lệnh khởi động, thư mục chạy, port và process/session ID nếu biết. Phiên sau phải kiểm tra lại, không coi ID cũ là bằng chứng server còn sống.
8. Không ghi mật khẩu, token hoặc giá trị secret vào các file tiến độ. Chỉ ghi tên biến môi trường và nơi lấy tài khoản demo trong tài liệu dành cho local.

PROGRESS lưu trạng thái và bằng chứng; TODO lưu công việc và thứ tự thực hiện; AGENTS lưu quy tắc ổn định. Nếu sau này có `docs/IMPLEMENTATION_STATUS.md`, đồng bộ trạng thái tính năng với PROGRESS để tránh hai bản mâu thuẫn.

## Mục tiêu và phạm vi đã chốt

- Website demo desktop để kiểm tra nghiệp vụ và trình bày đồ án ứng dụng cloud. Frontend, backend và database chạy local; agent tự tạo database và dữ liệu mẫu.
- Tổ chức code thuận tiện chuyển lên AWS sau này. Demo đã chạy local và đã deploy thử trên AWS bằng EC2 + Docker + SQLite; chưa dùng managed service (RDS/Cognito/S3) và không bắt buộc tài khoản AWS để chạy demo local.
- Bám sát đủ 13 ảnh desktop, tham chiếu 1440 × 1024; không cần thiết kế hoặc nghiệm thu mobile/tablet.
- Giao diện và thông báo lỗi bằng tiếng Việt có dấu. Tên biến, mã nguồn và chú thích bằng tiếng Anh.
- Hai khu vực: Admin và Sinh viên. Giữ đúng tên, thứ tự sidebar và các luồng đã chốt.

## Công nghệ và kiến trúc

- Người dùng không bắt buộc framework hoặc hệ quản trị database. Stack đã triển khai: React 19/Vite 7/TypeScript/React Query, CSS riêng theo ảnh; Express 5/TypeScript; SQLite qua node:sqlite trên Node 24. Phiên bản chính xác nằm trong package-lock.json.
- Frontend dùng CSS chung tại apps/web/styles.css thay Tailwind; font Be Vietnam Pro đóng gói local, icon Lucide và bìa SVG tự tạo. Không dựng lại stack khác khi tiếp tục nếu chưa có nhu cầu thay đổi rõ ràng.
- Backend local cần API thật, xác thực thật và logic nghiệp vụ chạy độc lập với giao diện. Chọn runtime/framework đơn giản, có lệnh build/start, dễ đóng gói và có endpoint kiểm tra sức khỏe.
- Chọn database quan hệ có migrations, khóa ngoại, unique constraints và transaction phù hợp. Nếu dùng SQLite local, ghi rõ phần chuyển driver/schema/migrations khi dùng PostgreSQL trên AWS; không hứa chỉ đổi biến môi trường.
- Không bắt buộc Docker khi máy chưa có. Kiểm tra công cụ và phiên bản thực tế trước khi quyết định cách setup.
- Tách frontend, API handlers, services nghiệp vụ, truy cập database, auth và file storage. Không để component giao diện trực tiếp quyết định quyền hoặc ghi database.
- Cấu trúc thực tế: `apps/web`, `apps/api`, `db/migrations`, `db/seed.ts`, `public/assets`, `tests`, `scripts` và `docs`. Database/upload tại `.data`, test dùng `.test-data` riêng, kết quả build tại `dist`; giữ các dữ liệu runtime này ngoài Git.
- Cấu hình qua biến môi trường: database, API origin, port, session secrets và nơi lưu file. Không hardcode đường dẫn Windows/localhost vào nghiệp vụ. Có `.env.example`, không commit secret.
- Gom đọc/ghi bìa sách và avatar qua một tầng storage nhỏ để thay local storage bằng S3 sau này. Tách xác thực khỏi nghiệp vụ để có thể thay provider khi cần.
- Database, file upload và session cần có kế hoạch lưu bền vững khi chuyển cloud. Mô tả phương án trong `docs/AWS_MIGRATION.md`; không tự xây toàn bộ IaC hoặc vận hành production ở giai đoạn demo.
- Khi chọn dependency, kiểm tra phiên bản và tài liệu chính thức phù hợp; giữ lockfile, tránh thêm thư viện không phục vụ yêu cầu.

## Quy tắc nghiệp vụ bắt buộc

- Đăng ký luôn tạo Sinh viên ở backend. Đăng nhập điều hướng theo quyền thực tế; không cho client tự cấp Admin.
- Admin tạo lớp và phân sinh viên tại mục Người dùng. Sinh viên chỉ thấy lớp được phân; không tự tham gia lớp.
- Điểm danh theo từng buổi: Admin mở/đóng, Sinh viên bấm một lần. Backend kiểm tra tư cách thành viên và trạng thái buổi ngay khi ghi.
- Chỉ có hai trạng thái cá nhân: Đã điểm danh / Chưa điểm danh. Không thêm QR, camera, GPS, nhận diện khuôn mặt, mã xác nhận hoặc kiểm tra Wi-Fi/IP.
- Unique constraint chống điểm danh trùng theo sinh viên–buổi. Admin được sửa trạng thái, phải lưu dấu vết và bảo toàn lịch sử khi thay đổi phân lớp.
- Phân biệt đầu sách và từng bản sách. Mượn/trả trực tiếp tại thư viện do Admin ghi nhận; không có mượn hoặc trả online phía Sinh viên.
- Gia hạn phải gửi yêu cầu và được Admin xét duyệt. Không nhân đôi yêu cầu đang chờ cho một lượt mượn.
- Mượn/trả và duyệt gia hạn cập nhật nhất quán; một bản sách không có hai lượt mượn đang hoạt động, tồn kho không âm.
- Admin có thể xóa người dùng/sách trong form chỉnh sửa, luôn có xác nhận. Xóa dùng deleted_at để ẩn khỏi danh sách và giữ lịch sử; chặn người dùng còn phiếu chưa trả hoặc sách còn bản đang mượn. Không xóa Admin. Xóa người dùng phải hủy session và gỡ phân lớp hiện tại, giữ snapshot/attendance/loans/audit. Email/MSSV/mã sách đã dùng vẫn được giữ duy nhất trong lịch sử.
- Backend kiểm tra quyền từng tài nguyên, ngăn truy cập chéo tài khoản. Không tin `userId` hoặc `role` do client gửi như bằng chứng xác thực.
- Hash mật khẩu phù hợp. Không dùng localStorage làm nguồn xác thực, phân quyền hoặc database nghiệp vụ.
- Hồ sơ có trang xem và trang cài đặt riêng; lưu xong phải giữ dữ liệu sau refresh/khởi động lại.
- Thống kê và trạng thái tính từ database. Hiển thị giờ Việt Nam `Asia/Ho_Chi_Minh`, ngày `dd/MM/yyyy`, giờ `HH:mm`; không hardcode ngày trong ảnh làm đồng hồ nghiệp vụ.
- Seed tái chạy được, dữ liệu nhất quán và đủ tình huống demo; không xóa/ghi đè dữ liệu người dùng. Reset database là lệnh riêng được mô tả rõ.

## Quy tắc giao diện và chất lượng

- Màu chính `#2563EB`, nền `#F8FAFC`, thẻ trắng, chữ `#0F172A`, viền `#E2E8F0`; font Be Vietnam Pro hoặc tương đương, icon nét mảnh, bo góc khoảng 12px.
- Sidebar desktop khoảng 224px, topbar khoảng 72px. Admin quản lý sách theo hàng ngang; Sinh viên khám phá sách theo lưới bốn cột.
- Dùng HTML/component thật, không dùng ảnh mockup làm toàn trang. Sửa lỗi chữ và số do ảnh tạo sinh.
- Có tải/rỗng/lỗi/thành công, form có nhãn và xác thực dữ liệu, thao tác bàn phím/focus rõ, xác nhận thao tác quan trọng.
- Không làm nút giả hoặc thông báo thành công giả. Nếu chi tiết trong ảnh thuộc phần hoãn, bỏ hoặc thể hiện chưa hỗ trợ rõ ràng và ghi vào tài liệu.
- Ưu tiên code rõ ràng và component dùng chung; không refactor hoặc thêm tính năng ngoài phạm vi chỉ để mở rộng tương lai.
- Chạy build/typecheck/lint theo scripts thực tế, cùng kiểm thử tập trung vào phân quyền, điểm danh lặp/buổi đóng, tồn kho và gia hạn. Không báo đã chạy kiểm tra nếu chưa chạy.
- Nghiệm thu kịch bản 1–11 của bản bàn giao; kịch bản 12 chỉ kiểm tra desktop. Đối chiếu đủ 13 ảnh và kiểm tra lưu bền vững sau refresh/khởi động lại backend.

## Các phần chủ động hoãn

Chưa làm quên/đặt lại mật khẩu, xác minh/gửi email hoặc hộp thư kiểm thử, thông báo, mobile, AWS/Cognito/S3 thực tế, IaC, CI/CD và giám sát production. Đăng ký local không bị chặn bởi xác minh email.

Đặt trước sách, tiền phạt, AI, xuất báo cáo và đăng nhập mạng xã hội cũng ngoài phạm vi hiện tại. Không tự thêm luật giới hạn 5 sách/14 ngày/gia hạn một lần từ README cũ.

Liệt kê cụ thể từng phần hoãn hoặc còn dở trong PROGRESS và tài liệu trạng thái: hiện trạng, lý do, vị trí code nếu đã có, phụ thuộc, việc cần làm và cách kiểm tra sau này. Không tự cắt các nghiệp vụ demo chính.

## Bàn giao khi triển khai xong

- Source chạy được, database local, migrations/seed và mô tả schema.
- LOCAL_SETUP.md với điều kiện môi trường, lệnh setup/migrate/seed/build/start thực tế, URL/port và hướng dẫn tài khoản demo local; README.md mô tả đúng bản demo đã deploy và danh sách nhiệm vụ nghiệm thu cho thành viên.
- `.env.example`, `docs/DEMO_GUIDE.md`, `docs/AWS_MIGRATION.md`, `docs/IMPLEMENTATION_STATUS.md`.
- Kết quả kiểm tra có bằng chứng, phần còn thiếu và checkpoint tiếp tục trong PROGRESS/TODO. Hoàn thành demo local không đồng nghĩa đã kiểm thử hoặc triển khai lên AWS.
