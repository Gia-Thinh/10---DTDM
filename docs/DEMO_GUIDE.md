# Kịch bản trình bày SmartEdu local

Chạy theo [LOCAL_SETUP.md](../LOCAL_SETUP.md), mở desktop 1440 × 1024 hoặc cửa sổ desktop đủ rộng. Dùng một cửa sổ thường cho Admin và một cửa sổ ẩn danh hoặc browser profile khác cho Sinh viên để giữ hai phiên độc lập. Hai tab cùng profile dùng chung cookie, đăng nhập tab này sẽ thay tài khoản của tab kia.

Tài khoản/mật khẩu demo nằm trong [LOCAL_SETUP.md](../LOCAL_SETUP.md). Các thao tác dưới đây thay đổi dữ liệu local thật; không tự reset giữa các bước.

## 1. Giới thiệu và đăng nhập

1. Admin đăng nhập `admin@smartedu.local`, xem dashboard: 8 đầu sách, 79 bản, 12 Sinh viên và thống kê mượn/điểm danh thật.
2. Giới thiệu hai khu vực; tìm một người theo MSSV, email hoặc số điện thoại tại Người dùng.
3. Nếu muốn demo đăng ký, tạo một tài khoản Sinh viên mới, đăng nhập và cho thấy chưa có lớp. Admin dùng Người dùng → Phân lớp để thêm tài khoản đó vào một lớp; tài khoản mới không thể tự cấp Admin hoặc tự tham gia lớp.

## 2. Điểm danh giữa hai vai trò

1. Admin vào Người dùng, xem 3 lớp; có thể tạo lớp demo và thêm Minh Anh cùng Hoàng Nam vào lớp đó. Điều này thể hiện rõ nơi tạo/phân lớp.
2. Vào Điểm danh → lớp vừa chọn. Tạo buổi mới có ngày hôm nay, tên dễ nhận biết, giờ bắt đầu/kết thúc hợp lệ.
3. Nếu dùng CNTT01 có buổi seed đang mở, đóng buổi seed trước để buổi mới dễ thấy trong danh sách Sinh viên. Buổi đã đóng không mở lại; có thể tạo buổi tiếp theo.
4. Mở buổi mới. Danh sách tham dự được chốt từ phân lớp hiện tại.
5. Sinh viên đăng nhập Minh Anh (`2251120001`), vào Điểm danh, chọn lớp/buổi. Bấm Điểm danh, thấy kết quả và giờ server; refresh vẫn còn.
6. Admin thấy số đếm tăng sau tải lại hoặc tối đa khoảng 15 giây do polling. Thử tìm MSSV và lọc Đã/Chưa điểm danh.
7. Admin sửa trạng thái một người. UI ghi rõ khi kết quả do Admin sửa; backend lưu audit trước/sau. Sinh viên không thể ghi đè quyết định sửa thủ công bằng nút điểm danh.
8. Đóng buổi. Sinh viên chưa điểm danh không còn nút khả dụng; backend cũng chặn request mới.

Minh Anh đã điểm danh buổi seed CNTT01/Buổi 03 khi QA, vì vậy ưu tiên buổi mới để trình bày thao tác lần đầu. Buổi CNTT02 seed chưa mở và CNTT03 đã đóng có sẵn để minh họa trạng thái.

## 3. Thư viện, mượn, gia hạn và trả

1. Sinh viên vào Trang chủ: tìm `hoang tu be` rồi bấm Tìm kiếm hoặc Enter, lọc tác giả/thể loại/tình trạng, xem chi tiết sách. Không có nút mượn online.
2. Admin vào Quản lý sách, thêm/chỉnh sửa một đầu sách nếu muốn; giải thích đầu sách khác từng bản sách. Không giảm tổng số bản thấp hơn số đang mượn.
3. Admin vào Sách đang mượn → Tạo phiếu mượn. Chọn Minh Anh, một đầu sách còn bản sẵn sàng và bản cụ thể, ngày mượn/hạn trả. Hạn mặc định là gợi ý có thể sửa, không phải luật giới hạn 14 ngày.
4. Sinh viên vào Sách của tôi, thấy sách mới và số đếm cập nhật. Gửi Yêu cầu gia hạn và xác nhận; nút chuyển Chờ duyệt, không tạo yêu cầu chờ thứ hai.
5. Admin chọn tab Yêu cầu gia hạn, duyệt và chọn hạn mới sau hạn cũ; phía Sinh viên thấy kết quả/hạn trả mới. Có thể dùng yêu cầu seed PM003 để minh họa từ chối thay vì tạo thêm.
6. Admin chọn Nhận trả và xác nhận đã nhận sách tại quầy. Tồn kho tăng, sách rời danh sách đang mượn của Sinh viên và sang lịch sử.
7. Chỉ ra ba màu đang mượn/gần hạn/quá hạn cùng chữ trạng thái, được tính theo hạn trả và ngày hiện tại.

## 4. Hồ sơ và tính bền vững

1. Sinh viên mở hồ sơ từ avatar và từ sidebar để thấy cùng một trang.
2. Chỉnh sửa thông tin mở trang riêng. Đổi địa chỉ hoặc số điện thoại, lưu và refresh; có thể chọn JPG/PNG tối đa 5 MB để đổi avatar.
3. MSSV, mã bạn đọc và ngày tham gia chỉ đọc. Quên mật khẩu/email chưa thuộc bản demo.
4. Dừng server, chạy lại, đăng nhập và kiểm tra một kết quả điểm danh/lượt mượn/hồ sơ đã lưu. Database nằm tại `.data/smartedu.sqlite` hoặc DATABASE_PATH đã chọn.

## 5. Giải thích hướng cloud

Dùng `docs/SCHEMA.md` để giới thiệu quan hệ dữ liệu và constraints. Dùng `docs/AWS_MIGRATION.md` để trình bày phần tách API/services/database/storage, cấu hình môi trường và lộ trình AWS. Bản demo đã deploy trên AWS single-instance (EC2 + Docker + SQLite), nhưng chưa tích hợp Cognito/S3/RDS; đây là kịch bản cho phiên bản local đã chạy và kiểm tra.

Khi kết thúc, liệt kê phần hoãn từ `docs/IMPLEMENTATION_STATUS.md`. Không mô tả email, cloud hoặc mobile như chức năng đã có.
