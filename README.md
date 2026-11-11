# 🎓 SmartEdu – Hệ thống Điểm danh & Quản lý Thư viện Thông minh

> Nền tảng web chạy trên **AWS (serverless)** giúp nhà trường điểm danh học sinh/sinh viên bằng **QR động** và **nhận diện khuôn mặt**, đồng thời quản lý **mượn – trả sách** thư viện tự động.

![AWS](https://img.shields.io/badge/Cloud-AWS-orange)
![Serverless](https://img.shields.io/badge/Architecture-Serverless-blue)
![License](https://img.shields.io/badge/License-MIT-green)

---

## 📌 Mục lục
1. [Giới thiệu](#-giới-thiệu)
2. [Tính năng](#-tính-năng)
3. [Kiến trúc hệ thống](#-kiến-trúc-hệ-thống)
4. [Công nghệ sử dụng](#-công-nghệ-sử-dụng)
5. [Cấu trúc repository](#-cấu-trúc-repository)
6. [Thiết kế cơ sở dữ liệu](#-thiết-kế-cơ-sở-dữ-liệu)
7. [Hướng dẫn cài đặt & triển khai](#-hướng-dẫn-cài-đặt--triển-khai)
8. [CI/CD](#-cicd)
9. [Bảo mật & quyền riêng tư](#-bảo-mật--quyền-riêng-tư)
10. [Phân công nhóm](#-phân-công-nhóm)
11. [Lộ trình 8 tuần](#-lộ-trình-8-tuần)
12. [Chi phí ước tính](#-chi-phí-ước-tính)
13. [Đóng góp](#-đóng-góp)

---

## 📖 Giới thiệu

Các trường học thường điểm danh thủ công (tốn thời gian, dễ điểm danh hộ) và quản lý thư viện bằng sổ sách hoặc phần mềm rời rạc. **SmartEdu** gộp hai nghiệp vụ vào một hệ thống trên đám mây:

- Điểm danh nhanh, khó gian lận, có báo cáo chuyên cần theo thời gian thực.
- Mượn/trả sách bằng mã QR/barcode, tự tính phạt, nhắc hạn trả qua email.
- Tự động mở rộng theo số người dùng, chi phí theo mức sử dụng thực tế.

**Đối tượng sử dụng:** Học sinh/Sinh viên · Giảng viên/Giáo viên · Thủ thư · Quản trị viên.

---

## ✨ Tính năng

### Điểm danh
- Giảng viên mở buổi học và hiển thị **QR động** (làm mới mỗi 30 giây).
- Sinh viên **quét QR** hoặc **chụp ảnh khuôn mặt** để điểm danh.
- Tự phân loại: đúng giờ / trễ / vắng; cho phép giảng viên sửa thủ công.
- Chống gian lận: token có hạn, giới hạn thời gian buổi học, kiểm tra thiết bị/IP.

### Thư viện
- Quản lý đầu sách, bản sao, tìm kiếm theo tên/tác giả/thể loại.
- Mượn – trả – gia hạn bằng quét mã; giới hạn 5 sách / 14 ngày / gia hạn 1 lần.
- Tính phạt quá hạn, đặt trước sách, in mã QR/barcode cho từng bản sao.

### Thông minh & Báo cáo
- Nhận diện khuôn mặt bằng **Amazon Rekognition**.
- Gợi ý sách theo lịch sử mượn.
- Email nhắc hạn trả sách, cảnh báo sinh viên vắng quá 20% số buổi.
- Dashboard chuyên cần và thống kê thư viện; xuất **Excel/PDF**.

---

## 🏗 Kiến trúc hệ thống

```
Người dùng ──► Route 53 ──► CloudFront (CDN + HTTPS + WAF)
                               │
              ┌────────────────┴───────────────┐
              ▼                                ▼
     S3 (React SPA)                  API Gateway (REST)
                                        │  ▲ xác thực JWT
                                        │  └── Cognito User Pool
                                        ▼
                Lambda: auth-users │ attendance │ library │ reports
                     │         │          │            │
                     ▼         ▼          ▼            ▼
              RDS PostgreSQL  S3 (ảnh)  Rekognition  SES / SNS
                     ▲
   EventBridge (cron hằng ngày: quét sách quá hạn, báo vắng) ──► Lambda

 Giám sát: CloudWatch + X-Ray     Bảo mật: IAM · Secrets Manager · KMS
 CI/CD: GitHub Actions ──► AWS SAM / Terraform ──► AWS
```

**Vì sao chọn mô hình này?**
- **Serverless:** không phải quản trị máy chủ, tự scale khi nhiều sinh viên quét cùng lúc.
- **PostgreSQL:** dữ liệu quan hệ rõ ràng (sinh viên – lớp – buổi học – sách – phiếu mượn).
- **Cognito:** có sẵn đăng ký/đăng nhập, phân quyền theo group.

---

## 🧰 Công nghệ sử dụng

| Lớp | Công nghệ |
|---|---|
| Frontend | React + Vite + TypeScript, TailwindCSS, React Query, `html5-qrcode` |
| Backend | AWS Lambda (Node.js/Python), API Gateway |
| Xác thực | Amazon Cognito (4 group: `student`, `teacher`, `librarian`, `admin`) |
| CSDL | Amazon RDS PostgreSQL (hoặc Aurora Serverless v2) |
| Lưu trữ | Amazon S3 |
| AI | Amazon Rekognition |
| Thông báo | Amazon SES / SNS |
| Lập lịch | Amazon EventBridge |
| Hạ tầng | AWS SAM hoặc Terraform |
| CI/CD | GitHub Actions (OIDC) |
| Giám sát | CloudWatch, X-Ray |

> Dùng Azure? Tương ứng: Static Web Apps, Functions, Entra External ID, Azure Database for PostgreSQL, Azure AI Face, Communication Services, Logic Apps, Azure Monitor.

---

## 📁 Cấu trúc repository

```
smartedu/
├── infra/                # IaC: SAM/Terraform (VPC, RDS, Cognito, API, S3, CloudFront)
├── backend/
│   ├── auth-users/       # Người dùng, lớp, môn học
│   ├── attendance/       # Buổi học, QR, nhận diện khuôn mặt
│   ├── library/          # Sách, mượn/trả, phạt, đặt trước
│   ├── reports/          # Báo cáo, xuất Excel/PDF
│   └── shared/           # Thư viện dùng chung (DB, auth, logger)
├── database/
│   ├── migrations/       # Migration (Prisma/Flyway/Alembic)
│   └── seed/             # Dữ liệu mẫu (~200 đầu sách)
├── frontend/             # React SPA
├── tests/                # Unit, API (Postman/Newman), E2E (Playwright), tải (k6)
├── docs/                 # Kiến trúc, OpenAPI, báo cáo bảo mật, slide
└── .github/workflows/    # Pipeline CI/CD
```

---

## 🗄 Thiết kế cơ sở dữ liệu

| Nhóm | Bảng |
|---|---|
| Người dùng | `users` (cognito_sub, role, mã SV, face_id) |
| Học vụ | `courses`, `classes`, `enrollments` |
| Điểm danh | `sessions` (qr_secret, thời gian), `attendance` (phương thức qr/face, trạng thái present/late/absent) |
| Thư viện | `books`, `book_copies`, `loans`, `fines`, `reservations` |
| Hệ thống | `notifications_log` |

Sơ đồ ERD chi tiết: xem `docs/erd.png`.

---

## 🚀 Hướng dẫn cài đặt & triển khai

### Yêu cầu
- Tài khoản AWS (đã bật MFA, đặt **Budget Alert**)
- AWS CLI v2, AWS SAM CLI (hoặc Terraform), Node.js ≥ 20, Git

### Các bước

```bash
# 1. Clone dự án
git clone https://github.com/<your-org>/smartedu.git
cd smartedu

# 2. Đăng nhập AWS
aws configure sso

# 3. Triển khai hạ tầng + backend (môi trường dev)
cd infra
sam build
sam deploy --guided --stack-name smartedu-dev

# 4. Tạo CSDL (chạy qua Lambda hoặc SSM Session Manager, không mở public RDS)
cd ../database
npx prisma migrate deploy
npm run seed

# 5. Tạo Rekognition Collection
aws rekognition create-collection --collection-id smartedu-faces

# 6. Build & đưa frontend lên S3 + CloudFront
cd ../frontend
cp .env.example .env        # điền API URL, Cognito User Pool ID, Client ID
npm ci && npm run build
aws s3 sync dist/ s3://smartedu-dev-web --delete
aws cloudfront create-invalidation --distribution-id <ID> --paths "/*"
```

### Chạy thử ở máy local

```bash
cd frontend && npm run dev          # giao diện
sam local start-api                 # API cục bộ
```

### Checklist trước khi go-live
- [ ] HTTPS hoạt động, WAF bật
- [ ] RDS trong private subnet, bật backup tự động
- [ ] Không còn secret trong code
- [ ] CloudWatch Alarm gửi email cho cả nhóm
- [ ] Đã kiểm thử tải 200 người dùng đồng thời
- [ ] Có màn hình đồng ý sử dụng dữ liệu khuôn mặt
- [ ] Đã xoá tài nguyên thừa để tránh phát sinh phí

---

## 🔄 CI/CD

| Sự kiện | Hành động |
|---|---|
| Pull Request → `develop` | Lint → unit test → `sam validate` |
| Merge vào `develop` | Tự động deploy môi trường **dev** |
| Merge vào `main` (được duyệt) | Deploy môi trường **prod** |

Pipeline dùng **OIDC** để GitHub Actions nhận quyền AWS, không lưu access key trong repo.

**Quy ước nhánh:** `main` (production) · `develop` · `feature/<tên-tính-năng>`. Mọi Pull Request cần ít nhất 1 người review.

---

## 🔐 Bảo mật & quyền riêng tư

- Phân quyền tối thiểu (least privilege) bằng IAM; mật khẩu DB lưu trong Secrets Manager.
- Mã hoá dữ liệu nghỉ (S3, RDS) bằng KMS; truyền tải qua HTTPS.
- WAF giới hạn tần suất truy cập, rà soát theo OWASP Top 10.
- **Dữ liệu khuôn mặt là dữ liệu cá nhân nhạy cảm:** người dùng phải đồng ý trước khi đăng ký, và có quyền yêu cầu xoá dữ liệu.
- Luôn có phương án điểm danh thủ công khi nhận diện thất bại.

---

## 👥 Phân công nhóm

| Thành viên | Vai trò | Phụ trách chính |
|---|---|---|
| TV1 – *(tên)* | Cloud Architect / DevOps (Trưởng nhóm) | AWS account, IaC, mạng, CI/CD, CloudFront/Route 53, giám sát |
| TV2 – *(tên)* | Backend A | Cognito, API người dùng/lớp, điểm danh QR, nhận diện khuôn mặt, chống gian lận |
| TV3 – *(tên)* | Backend B + CSDL | ERD, migration, API sách, mượn/trả, phạt, đặt trước, gợi ý sách |
| TV4 – *(tên)* | Frontend | React SPA cho 4 vai trò, quét QR/camera, dashboard, responsive |
| TV5 – *(tên)* | Báo cáo, QA, Bảo mật, Tài liệu | SES/EventBridge, báo cáo & xuất file, kiểm thử, rà soát bảo mật, slide/video demo |

---

## 🗓 Lộ trình 8 tuần

| Tuần | Mục tiêu |
|---|---|
| 1 | Phân tích yêu cầu, ERD, wireframe, setup AWS + repo |
| 2 | Hạ tầng dev (VPC, RDS, Cognito, S3), đăng nhập, API sách + seed |
| 3 | API Gateway, CI/CD backend, QR điểm danh, mượn/trả, UI sinh viên |
| 4 | Rekognition, phạt/gia hạn/đặt trước, CloudFront + CI/CD frontend, email nhắc hạn |
| 5 | Monitoring, WAF, chống gian lận, gợi ý sách, UI thủ thư/admin, API báo cáo |
| 6 | Môi trường prod, domain + HTTPS, dashboard, kiểm thử E2E + tải |
| 7 | Tối ưu chi phí, backup, rà soát bảo mật, hoàn thiện UI/UX |
| 8 | Chốt triển khai production, tài liệu, slide, video demo |

---

## 💰 Chi phí ước tính

Với quy mô demo (vài trăm người dùng), Lambda, API Gateway, S3, CloudFront, Cognito và SES gần như nằm trong free tier. Khoản chi chính là **RDS** (~15–30 USD/tháng nếu chạy liên tục) và **Rekognition** (theo số ảnh). Giá và free tier có thể thay đổi, hãy kiểm tra bảng giá AWS hiện hành.

**Mẹo tiết kiệm:** tắt RDS ngoài giờ làm việc, dùng Aurora Serverless v2, gắn tag cho mọi tài nguyên, đặt Budget Alert.

---

## 🤝 Đóng góp

1. Tạo nhánh: `git checkout -b feature/ten-tinh-nang`
2. Commit theo chuẩn: `feat: ...`, `fix: ...`, `docs: ...`
3. Push và tạo Pull Request vào `develop`
4. Chờ review và CI chạy xanh trước khi merge

---

## 📄 Giấy phép

Phát hành theo giấy phép **MIT**. Xem file `LICENSE`.

---

<p align="center">Được thực hiện bởi nhóm SmartEdu · Đề tài Điện toán đám mây</p>
