# Schema và quy tắc dữ liệu

Schema nguồn: `db/migrations/001_initial.sql`. Migrations được ghi vào `schema_migrations`; seed một lần được ghi trong `seed_runs`.

Migration `002_archive_users_books.sql` thêm `deleted_at` nullable vào users/books. Các bản ghi cũ giữ nguyên; NULL là chưa xóa. Xóa người dùng/sách chỉ ghi thời điểm xóa, không xóa vật lý các bản ghi đang được lịch sử tham chiếu.

```mermaid
erDiagram
  users ||--o{ auth_sessions : authenticates
  users ||--o{ enrollments : enrolls
  classes ||--o{ enrollments : includes
  classes ||--o{ course_sessions : schedules
  course_sessions ||--o{ session_roster : freezes
  users ||--o{ session_roster : attends
  session_roster ||--o| attendance : records
  users ||--o{ attendance_audit : edits
  books ||--o{ book_copies : owns
  book_copies ||--o{ loans : circulates
  users ||--o{ loans : borrows
  loans ||--o{ renewal_requests : requests
```

| Bảng | Mục đích và ràng buộc chính |
| --- | --- |
| users | Thông tin tài khoản/profile; email không phân biệt hoa thường, MSSV và mã bạn đọc duy nhất; role admin/student; mật khẩu scrypt có salt |
| auth_sessions | Hash SHA-256 của token ngẫu nhiên, user_id và thời điểm hết hạn; token gốc chỉ ở cookie HttpOnly/SameSite=Strict |
| classes / enrollments | Lớp và quan hệ nhiều–nhiều; mã lớp duy nhất, không trùng cặp lớp–sinh viên |
| course_sessions | Buổi thuộc lớp; planned/open/closed; ngày và giờ dự kiến, thời điểm mở/đóng |
| session_roster | Snapshot sinh viên khi mở; khóa chính (session_id,user_id), không đổi theo phân lớp sau đó |
| attendance | Một kết quả mỗi sinh viên/buổi; present 0/1, marked_at, source student/admin/seed; FK tới snapshot |
| attendance_audit | Người sửa, người được sửa, buổi, trước/sau và thời điểm sửa |
| books / book_copies | Đầu sách và từng bản có mã riêng; bản retired không tính tồn kho hiện hành, giữ lịch sử |
| loans | Ngày mượn/hạn trả/ngày trả; partial unique index chỉ cho một lượt chưa trả trên mỗi bản sách |
| renewal_requests | pending/approved/rejected, thời điểm/người xử lý/hạn mới/ghi chú; mỗi lượt mượn chỉ có một yêu cầu pending |

Nghiệp vụ cập nhật quan trọng dùng `BEGIN IMMEDIATE`/COMMIT/ROLLBACK. SQLite bật foreign_keys, WAL và busy_timeout. Server kiểm tra lại dữ liệu trong transaction, không chỉ dựa trên trạng thái nút ở frontend.

## Các quyết định triển khai

- Xóa chỉ dành cho Admin và dùng transaction: chặn người dùng còn lượt mượn chưa trả, chặn đầu sách còn bản đang được mượn và không cho xóa Admin. Xóa người dùng đặt active=0, hủy auth_sessions, gỡ enrollments; giữ nguyên session_roster/attendance/audit/loans. Xóa sách đánh dấu deleted_at và retired mọi bản sao; giữ tên sách và phiếu đã trả để hiển thị lịch sử. Danh sách/đăng nhập/phân lớp/mượn mới không nhận bản ghi đã xóa; thống kê đếm bản ghi chưa xóa. Không cho PATCH hồi sinh bản ghi đã xóa; email/MSSV/mã sách giữ unique kể cả sau xóa. Chưa có API/UI khôi phục.

- Buổi chưa mở dùng sĩ số phân lớp hiện tại; buổi đã mở/đóng dùng snapshot. Sinh viên được thêm sau khi mở không thuộc snapshot của buổi cũ; gỡ phân lớp không xóa lịch sử, nhưng người bị gỡ không truy cập buổi qua API cá nhân nữa.
- Điểm danh do Sinh viên tạo lấy tài khoản từ session và thời gian server. Request lặp khi đã điểm danh trả lại cùng kết quả; khi Admin đã đóng, request mới bị từ chối.
- Admin sửa kết quả sẽ ghi source admin và audit. Khi sửa về Chưa điểm danh, Sinh viên phải liên hệ Admin để điều chỉnh, không được bấm lại để ghi đè.
- Tồn kho tính từ bản chưa retired trừ phiếu đang hoạt động; không có cột tổng tồn cần đồng bộ thủ công.
- Nhận trả tự từ chối yêu cầu gia hạn đang chờ với ghi chú sách đã trả. Gia hạn được duyệt phải có hạn mới sau hạn cũ và không trước ngày hiện tại.
- Không áp đặt số sách tối đa, số ngày bắt buộc hoặc số lần gia hạn tối đa. Form phiếu mượn gợi ý hạn 14 ngày có thể sửa; form duyệt gợi ý cộng 7 ngày có thể sửa.
- Ngày chỉ có ngày lưu ISO YYYY-MM-DD; timestamp lưu ISO UTC. Quá hạn bắt đầu khi ngày Việt Nam hiện tại lớn hơn due_on, tức hết ngày đến hạn theo giờ Việt Nam. Gần hạn mặc định còn 0–3 ngày, cấu hình qua NEAR_DUE_DAYS.
- Seed theo ngày tạo lần đầu, không tự đổi ngày hoặc ghi đè dữ liệu khi chạy lại. Ngày và số liệu trong ảnh chỉ dùng tham khảo thiết kế.

Database hiện dùng SQLite và SQL với placeholder `?`. Chuyển PostgreSQL cần thay driver, xử lý async/transaction và migrations; xem hướng dẫn AWS, không chỉ thay DATABASE_PATH.
