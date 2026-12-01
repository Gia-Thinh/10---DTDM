# SmartEdu — Demo điểm danh & quản lý thư viện

Website demo desktop (1440 × 1024) cho hai khu vực **Admin** và **Sinh viên**: quản lý người dùng/lớp, điểm danh theo buổi, quản lý sách và mượn – trả – gia hạn tại thư viện.

Ứng dụng đã chạy được **local** và đã **triển khai thử trên AWS** bằng một EC2 chạy Docker, SQLite trên EBS, pipeline GitHub → CodeDeploy. Tài liệu này mô tả đúng những gì đang có trong repo và cách nghiệm thu bản deploy; không mô tả kiến trúc dự kiến.

> **Lưu ý:** README này thay thế bản mô tả serverless trước đây. Các phần **QR động, nhận diện khuôn mặt, RDS PostgreSQL, Cognito, SES, tiền phạt, đặt trước sách, xuất Excel/PDF** chưa được triển khai và **không** có trong bản demo. Xem mục [Phần chưa làm](#-phần-chưa-làm).

## Mục lục

1. [Trạng thái hiện tại](#-trạng-thái-hiện-tại)
2. [Nghiệp vụ đã có](#-nghiệp-vụ-đã-có)
3. [Kiến trúc đang chạy trên AWS](#-kiến-trúc-đang-chạy-trên-aws)
4. [Công nghệ sử dụng](#-công-nghệ-sử-dụng)
5. [Cấu trúc repository](#-cấu-trúc-repository)
6. [Chạy local](#-chạy-local)
7. [Triển khai AWS (đã thực hiện)](#-triển-khai-aws-đã-thực-hiện)
8. [Lỗi đã gặp và cách xử lý](#-lỗi-đã-gặp-và-cách-xử-lý)
9. [Nhiệm vụ nghiệm thu](#-nhiệm-vụ-nghiệm-thu)
10. [Chi phí](#-chi-phí)
11. [Phần chưa làm](#-phần-chưa-làm)
12. [Tài liệu liên quan](#-tài-liệu-liên-quan)

## 📌 Trạng thái hiện tại

| Hạng mục | Trạng thái | Ghi chú |
| --- | --- | --- |
| Demo local | ✅ Chạy được | Node 24, SQLite, seed demo; xem [LOCAL_SETUP.md](LOCAL_SETUP.md) |
| Hạ tầng AWS | ✅ Stack `smartedu-demo` | Region Sydney `ap-southeast-2` (region Free plan của tài khoản) |
| Pipeline | ✅ Source → Deploy | GitHub → CodeDeploy group `smartedu-ec2-v2`; không dùng CodeBuild |
| Build image | ✅ Trên EC2 | Instance tự `docker build`, deploy lần đầu 5–15 phút |
| Chạy ứng dụng | ✅ Container `smartedu` | Cổng 80 → 3001, health tại `/api/health` |
| HTTPS (CloudFront) | ⛔ Chưa bật | Tài khoản chưa được AWS xác minh cho CloudFront; đang chạy HTTP |
| Dữ liệu | ✅ SQLite trên EBS | Volume `/var/lib/smartedu`, **không** chạy seed demo ở production |
| Admin production | ✅ Tạo từ SSM | `/smartedu/admin-email`, `/smartedu/admin-password` |
| Nghiệm thu | ✅ Đã nghiệm thu (N1–N6) | 30/11/2026; cả 6 việc đạt trên bản AWS. Ảnh/log gốc do nhóm lưu riêng ngoài repo; xem [mục 9](#-nhiệm-vụ-nghiệm-thu) |

Bản deploy **không có dữ liệu mẫu**: danh sách người dùng, lớp, sách, phiếu mượn ban đầu đều rỗng cho đến khi Admin tạo.

## ✨ Nghiệp vụ đã có

- Đăng ký, đăng nhập, ghi nhớ đăng nhập, đăng xuất; session lưu trong database và phân quyền ở cả API lẫn route.
- Quản lý người dùng, lớp và phân lớp nhiều–nhiều; sĩ số tính từ phân lớp hiện tại.
- Tạo buổi, mở/đóng buổi; Sinh viên điểm danh một lần; Admin sửa kết quả có lưu audit.
- Quản lý đầu sách và từng bản sách, bìa SVG tự tạo, tìm không dấu, lọc và phân trang.
- Mượn/trả tại quầy do Admin ghi nhận, tồn kho nhất quán, lịch sử cá nhân; gửi và duyệt/từ chối gia hạn.
- Hồ sơ và trang cài đặt riêng, avatar JPG/PNG; dashboard và thống kê tính từ database.
- Xóa người dùng/sách ngay trong form chỉnh sửa, có xác nhận; dùng `deleted_at`, giữ lịch sử và chặn xóa khi còn phiếu chưa trả/bản đang mượn.

Chi tiết từng màn hình và bằng chứng kiểm thử local: [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md).

## 🏗 Kiến trúc đang chạy trên AWS

```text
Trình duyệt
    │  HTTP (CloudFront HTTPS khi tài khoản được xác minh)
    ▼
EC2 t3.micro — tag Name=smartedu-app — public IPv4, SG chỉ mở cổng 80
    │
    │  docker run -p 80:3001
    ▼
Container smartedu (Node 24)
    ├── Express 5 phục vụ SPA đã build + REST API dưới /api
    └── SQLite tại /app/.data ← volume EBS 10 GB mount /var/lib/smartedu

CI/CD
GitHub (nhánh aws-deploy)
    └── CodePipeline: Source ──► Deploy
              │                    │
              │                    └── CodeDeploy agent trên EC2
              │                          ├── BeforeInstall   : swap 2 GB, dọn source
              │                          ├── Install         : copy repo → /opt/smartedu/app
              │                          ├── AfterInstall    : docker build smartedu:latest
              │                          ├── ApplicationStart: thay container, health, tạo Admin
              │                          └── ValidateService : GET /api/health
              └── artifact trong S3

Cấu hình & cảnh báo
    ├── SSM /smartedu/app-origin       → APP_ORIGIN, COOKIE_SECURE
    ├── SSM /smartedu/admin-email      → bootstrap Admin
    ├── SSM /smartedu/admin-password   → SecureString
    └── SNS + AWS Budgets ($1 và $5)
```

Điểm quan trọng:

- **Một instance duy nhất.** Rate limiter nằm trong bộ nhớ tiến trình; không chạy nhiều instance.
- **Container cũ giữ nguyên trong lúc build.** Không có hook `ApplicationStop`; container chỉ bị thay sau khi image mới build xong.
- **Migration chạy tự động khi container khởi động**, seed demo thì không.
- **Instance bị thay hoặc stop/start sẽ đổi public DNS** → URL đổi. Luôn lấy `SiteUrl` mới từ **CloudFormation → Outputs**.
- Volume dữ liệu có `DeleteOnTermination: true`: dữ liệu sống qua restart container và redeploy, nhưng **mất** khi instance bị thay hoặc stack bị xóa.

## 🧰 Công nghệ sử dụng

| Lớp | Công nghệ thực tế |
| --- | --- |
| Frontend | React 19, Vite 7, TypeScript, React Query, React Router, CSS viết tay (`apps/web/styles.css`), Lucide icons, font Be Vietnam Pro đóng gói local |
| Backend | Node.js 24, Express 5, TypeScript, Zod |
| Database | SQLite qua `node:sqlite`, migrations SQL có phiên bản trong `db/migrations` |
| Xác thực | Session lưu database, cookie HttpOnly; phân quyền kiểm tra ở backend |
| Đóng gói | Docker multi-stage (`node:24-bookworm-slim`), chạy bằng user `node` |
| Hạ tầng | CloudFormation: VPC, subnet, SG, EC2 + 2 EBS gp3, S3 artifact, IAM, SNS, Budgets; CloudFront tùy chọn |
| CI/CD | CodePipeline (Source → Deploy), CodeDeploy agent 2.x trên EC2, GitHub connection |
| Cấu hình | SSM Parameter Store + `/opt/smartedu/deploy.env`, `/opt/smartedu/smartedu.env` |
| Kiểm thử | `node:test` qua `tsx`, database riêng `.test-data` |

Không dùng: CodeBuild, ECR (resource còn trong template nhưng pipeline không gọi), RDS, Cognito, S3 cho file người dùng, Tailwind.

## 📁 Cấu trúc repository

```text
.
├── apps/
│   ├── api/                 # config, HTTP routes/auth, domain, services, database, storage
│   └── web/                 # React: api client, components, router, pages, CSS
├── db/
│   ├── migrations/          # schema SQL có phiên bản
│   ├── seed.ts              # dữ liệu demo local (không chạy trên AWS)
│   ├── admin.ts             # tạo Admin đầu tiên từ biến môi trường
│   └── cli.ts               # migrate / seed
├── infra/cloudformation/
│   └── smartedu.yaml        # toàn bộ hạ tầng AWS của bản demo
├── scripts/
│   ├── deploy/              # 01-before-install … 04-validate-service
│   └── dev.mjs              # launcher chạy API + Vite
├── public/assets/           # logo, avatar, 8 bìa SVG
├── tests/                   # kiểm thử API/nghiệp vụ
├── docs/                    # AWS, schema, demo, trạng thái triển khai
├── Dockerfile
├── appspec.yml              # hook CodeDeploy
├── buildspec.yml            # buildspec CodeBuild cũ, không dùng
├── LOCAL_SETUP.md
└── README.md
```

Thư mục runtime không commit: `dist/` (build), `.data/` (database + uploads local), `.test-data/`.

## 💻 Chạy local

Cần **Node.js 24+** và npm. Không cần Docker hay server database.

```bash
npm ci
npm run setup      # migrate + seed demo
npm run dev        # API :3001 + web :5173
```

Mở `http://127.0.0.1:5173`, health tại `http://127.0.0.1:3001/api/health`.

Tài khoản demo local, biến môi trường, lệnh kiểm tra và cách backup nằm trong **[LOCAL_SETUP.md](LOCAL_SETUP.md)**. Tài khoản demo local **không** dùng được trên bản AWS.

## 🚀 Triển khai AWS (đã thực hiện)

Chạy trong **AWS Console**, region **`ap-southeast-2`** (Sydney). CLI là tùy chọn.

### 1. Điều kiện trước

- Tài khoản AWS Free plan còn credit, đã bật MFA và đặt cảnh báo chi phí.
- Quyền tạo: CloudFormation, EC2, VPC, IAM role, S3, CodePipeline, CodeDeploy, SSM, SNS, Budgets.
- Nhánh `aws-deploy` đã push lên GitHub.

### 2. GitHub connection

**CodePipeline → Settings → Connections** → tạo connection tới GitHub, cấp quyền, copy ARN. Connection phải cùng region `ap-southeast-2`.

### 3. Tạo SSM parameter cho Admin (trước khi deploy)

```bash
aws ssm put-parameter --region ap-southeast-2 --name /smartedu/admin-email \
  --type String --value 'admin@cua-ban.example'

aws ssm put-parameter --region ap-southeast-2 --name /smartedu/admin-password \
  --type SecureString --value 'MatKhauDaiTu8KyTuTroLen'
```

Không ghi mật khẩu vào repo, README hay PROGRESS. Nếu thiếu tham số, deployment vẫn xanh nhưng **không có tài khoản Admin**.

Trên Console có thể làm tương tự tại **Systems Manager → Parameter Store → Create parameter** (chọn `SecureString` cho mật khẩu).

### 4. Tạo / cập nhật stack

Upload `infra/cloudformation/smartedu.yaml`, tick capability **IAM**. Tham số:

| Tham số | Giá trị dùng cho demo |
| --- | --- |
| `GitHubConnectionArn` | ARN ở bước 2 |
| `GitHubOwner` | `Gia-Thinh` |
| `GitHubRepo` | `10---DTDM` |
| `GitHubBranch` | `aws-deploy` (đổi sang `main` sau khi merge) |
| `NotificationEmail` | Email nhận cảnh báo Budgets (phải xác nhận link SNS) |
| `EnableCloudFront` | `false` cho tới khi AWS xác minh tài khoản |
| `InstanceType` | `t3.micro` |

Stack tạo: VPC + public subnet, SG chỉ mở cổng 80, EC2 AL2023 + root 20 GB + data 10 GB, CodeDeploy application `smartedu-app`, group `smartedu-ec2-v2`, pipeline `smartedu-pipeline`, S3 artifact, 2 budget `$1`/`$5`, SNS topic.

> Giữ group `smartedu-ec2` và `smartedu-ec2-v2` trong template để CloudFormation không phải xóa lịch sử deployment. Pipeline chỉ dùng `smartedu-ec2-v2`.

### 5. Instance tự cấu hình (userdata)

Userdata chỉ chạy **một lần khi instance được tạo**:

- Cài Docker, AWS CLI, CodeDeploy agent 2.x (`latestv2`, không cần Ruby).
- Tạo swap 2 GB để build trên t3.micro không bị OOM.
- Format + mount volume dữ liệu tại `/var/lib/smartedu`.
- Ghi `/opt/smartedu/deploy.env` chứa `AWS_REGION`.

Sửa userdata trong template **không** áp dụng cho instance đang chạy; nếu instance bị thay thì userdata mới chạy lại.

### 6. Chạy pipeline

**CodePipeline → smartedu-pipeline → Release change**. Chỉ có hai stage:

1. **Source** — lấy nhánh `aws-deploy`.
2. **Deploy** — CodeDeploy gọi agent trên instance, chạy lần lượt các hook trong `appspec.yml`.

Lần deploy đầu mất 5–15 phút vì phải `npm ci` và build TypeScript/Vite trong Docker trên t3.micro.

### 7. Kiểm tra sau deploy

Lấy `SiteUrl` và `InstancePublicDns` tại **CloudFormation → smartedu-demo → Outputs**, sau đó:

- `GET <SiteUrl>/api/health` → `{"status":"ok","database":true}`.
- Mở `<SiteUrl>`, đăng nhập Admin bằng tài khoản trong SSM.
- Tạo dữ liệu thử, redeploy, kiểm tra dữ liệu còn.
- Kiểm tra **Billing → Budgets** có `$1` và `$5`.

Checklist đầy đủ ở [mục 9](#-nhiệm-vụ-nghiệm-thu).

### 8. Bật HTTPS sau khi AWS xác minh CloudFront

Update stack với `EnableCloudFront=true`. Template tạo distribution dùng chứng chỉ `*.cloudfront.net`, origin là public DNS của EC2; `APP_ORIGIN` và `COOKIE_SECURE` tự đổi theo giá trị `/smartedu/app-origin` trong lần deploy kế tiếp.

### 9. Dọn dẹp

```bash
aws cloudformation delete-stack --region ap-southeast-2 --stack-name smartedu-demo
```

Xóa stack sẽ xóa EC2, volume dữ liệu và artifact. Sao lưu EBS snapshot trước nếu cần giữ dữ liệu.

## 🧯 Lỗi đã gặp và cách xử lý

Các lỗi dưới đây **đã thực sự xảy ra** khi deploy và đã được sửa trong template/script hiện tại.

| Lỗi | Nguyên nhân | Cách xử lý |
| --- | --- | --- |
| `Unrecognized resource types: [AWS::ECR::PublicRepository]` | ECR Public chỉ hỗ trợ `us-east-1`, tài khoản bị gắn Sydney | Dùng ECR private hoặc bỏ ECR khỏi luồng; giữ `ap-southeast-2` |
| `Your account must be verified before you can add new CloudFront resources` | CloudFront kiểm tra riêng tài khoản mới | `EnableCloudFront=false`, chạy HTTP trên public DNS; mở Support case để xác minh |
| `Cannot have more than 0 builds in queue for the account` | Quota CodeBuild của tài khoản bằng 0 | Bỏ stage Build; EC2 tự build Docker |
| `ApplicationStop failed` sau 0 giây | CodeDeploy agent chưa được cài, nên không có script của deployment trước | Cài agent 2.x trong userdata và thêm `AmazonEC2RoleforAWSCodeDeploy` cho instance role |
| Userdata dừng ngay dòng đầu, không có `/opt/codedeploy-agent` | AL2023 có `curl-minimal`, `dnf install curl` xung đột | Bỏ package `curl` khỏi userdata |
| Deploy treo hoặc container không lên | Build trên t3.micro hết RAM | Swap 2 GB trong `01-before-install.sh`; nếu vẫn thiếu, đổi `t3.small` |
| Instance đổi public DNS sau Update stack | CloudFormation thay instance khi launch template thay đổi | Luôn lấy `SiteUrl` mới từ Outputs |

Xem thêm: [docs/AWS_DEPLOY_GUIDE.md](docs/AWS_DEPLOY_GUIDE.md).

## ✅ Nhiệm vụ nghiệm thu

Phần này giao cho các thành viên còn lại kiểm tra bản deploy thật. Mỗi việc ghi rõ **cách làm**, **điều kiện đạt** và **bằng chứng cần lưu**.

**Người nhận:** TV1–TV5 (xem bảng phân công). **Báo cáo về:** nhóm trưởng/Cloud Architect. **Hạn:** theo lịch nhóm.

**Kết quả ghi nhận 30/11/2026:** N1–N6 đều đạt trên bản AWS; bảng chi tiết (người thực hiện, bằng chứng tóm tắt) nằm trong báo cáo Nhóm 10 mục 4.6 và Phụ lục B. Ảnh chụp/log gốc do nhóm lưu trong thư mục nghiệm thu, không đính kèm repository.

### Nguyên tắc bắt buộc

1. **Chỉ thao tác trên Console/website.** Không sửa source, migration, seed hay template.
2. **Không chạy `npm run db:seed`** trên bản AWS. Seed chỉ dành cho local.
3. **Không xóa stack, không terminate instance, không stop instance** trong lúc nghiệm thu: URL sẽ đổi hoặc mất dữ liệu.
4. **Không ghi mật khẩu Admin, ARN, token hay nội dung SSM** vào README, PROGRESS, issue hoặc ảnh chụp.
5. Dữ liệu thử phải dễ nhận biết: đặt tiền tố `NT-` trong tên lớp/sinh viên/sách, ví dụ `NT-Lớp 01`, `NT-Sách 01`.
6. Nếu một bước fail: **dừng lại**, chụp màn hình, lấy log theo hướng dẫn ở cuối mục, rồi báo nhóm trưởng. Không tự "sửa cho xanh".

### Bảng phân công

| # | Việc | Phụ trách | Thời lượng |
| --- | --- | --- | --- |
| N1 | Lấy URL mới và kiểm tra `/api/health` | TV1 — Cloud/DevOps | 10 phút |
| N2 | Đăng nhập Admin, xác nhận không có dữ liệu seed | TV4 — Frontend | 10 phút |
| N3 | Tạo lớp, sinh viên, phân lớp | TV3 — Backend/CSDL | 20 phút |
| N4 | Tạo buổi, điểm danh, sửa kết quả | TV2 — Backend nghiệp vụ | 20 phút |
| N5 | Tạo sách, mượn, gia hạn, trả | TV3 — Backend/CSDL | 20 phút |
| N6 | Kiểm tra lưu bền vững và Budgets | TV1 — Cloud/DevOps | 15 phút |
| — | Tổng hợp bằng chứng, cập nhật tài liệu | TV5 — QA/Tài liệu | sau N1–N6 |

Có thể đổi người phụ trách, miễn mỗi việc có **một** người chịu trách nhiệm và không hai người cùng sửa một bản ghi.

### N1 — URL và health

1. **CloudFormation → smartedu-demo → Outputs**, ghi lại `SiteUrl` và `InstancePublicDns`.
2. Mở `<SiteUrl>/api/health` trên browser.
3. Mở DevTools → Network, xem status code của request.

**Đạt khi:** JSON có `"status":"ok"` và `"database":true`, HTTP 200.
**Bằng chứng:** ảnh Outputs (che Account ID nếu cần) + ảnh JSON health.

### N2 — Đăng nhập Admin và trạng thái dữ liệu rỗng

1. Mở `<SiteUrl>` → trang đăng nhập.
2. Đăng nhập bằng email/mật khẩu Admin mà nhóm trưởng cung cấp riêng (lấy từ SSM, không dán vào báo cáo).
3. Xem Dashboard, Người dùng, Quản lý sách, Sách đang mượn.

**Đạt khi:** đăng nhập thành công, vào được khu vực Admin, các danh sách chỉ có dữ liệu do nhóm tạo (lần đầu rỗng), **không** có 12 sinh viên/8 đầu sách của seed local.
**Bằng chứng:** ảnh Dashboard và một danh sách rỗng.

### N3 — Lớp và sinh viên

1. **Người dùng → Tạo lớp**: `NT-Lớp 01`, chọn một môn, lưu.
2. **Người dùng → Tạo người dùng**: một Sinh viên `NT-Sinh viên 01`, email riêng, mật khẩu tạm.
3. Mở form chỉnh sửa người dùng vừa tạo → **Phân lớp** vào `NT-Lớp 01`.
4. Đăng xuất, đăng nhập bằng tài khoản Sinh viên đó ở cửa sổ ẩn danh.

**Đạt khi:** lớp và sinh viên lưu được, sĩ số lớp tăng, tài khoản Sinh viên chỉ thấy lớp được phân và **không** thấy nút quản trị.
**Bằng chứng:** ảnh danh sách lớp có sĩ số, ảnh sidebar Sinh viên.

### N4 — Buổi học và điểm danh

1. Admin: **Điểm danh → NT-Lớp 01 → Tạo buổi** với ngày hôm nay, giờ hợp lệ.
2. Mở buổi; kiểm tra danh sách tham dự có `NT-Sinh viên 01`.
3. Cửa sổ Sinh viên: vào **Điểm danh**, chọn buổi, bấm **Điểm danh**. Refresh trang.
4. Admin: tải lại danh sách, kiểm tra trạng thái; thử sửa trạng thái một lần.
5. Admin đóng buổi.

**Đạt khi:** Sinh viên điểm danh đúng một lần, refresh vẫn giữ kết quả; Admin thấy cập nhật và sửa được; sau khi đóng buổi Sinh viên không còn bấm được.
**Bằng chứng:** ảnh trước/sau khi điểm danh, ảnh buổi đã đóng.

### N5 — Sách, mượn, gia hạn, trả

1. Admin: **Quản lý sách → Thêm sách** `NT-Sách 01`, số bản `1`.
2. **Sách đang mượn → Tạo phiếu mượn**: chọn `NT-Sinh viên 01`, chọn bản sách, đặt hạn trả.
3. Cửa sổ Sinh viên: **Sách của tôi** → gửi **Yêu cầu gia hạn**. Bấm lại để chắc không tạo yêu cầu thứ hai.
4. Admin: tab **Yêu cầu gia hạn** → duyệt với hạn mới.
5. Admin: **Nhận trả** bản sách đó.

**Đạt khi:** mỗi bước cập nhật đúng trạng thái; không tạo được hai yêu cầu chờ cho một lượt mượn; sau khi trả, tồn kho về `1` và sách chuyển sang lịch sử.
**Bằng chứng:** ảnh phiếu mượn, ảnh yêu cầu gia hạn đang chờ, ảnh sau khi trả.

### N6 — Lưu bền vững và ngân sách

1. Ghi lại một bản ghi vừa tạo (ví dụ `NT-Sinh viên 01` và buổi đã điểm danh).
2. **CodePipeline → smartedu-pipeline → Release change**, chờ Deploy xanh.
3. Mở lại `<SiteUrl>`, đăng nhập, kiểm tra dữ liệu vẫn còn (URL không đổi nếu instance không bị thay).
4. **Billing → Budgets**: xác nhận budget `$1` và `$5` đang active; xem **Billing → Cost Explorer** cho chi phí public IPv4.
5. Nếu instance bị thay trong lúc redeploy: lấy lại `SiteUrl` mới và ghi rõ trong báo cáo.

**Đạt khi:** dữ liệu sống qua redeploy; hai budget hiển thị đúng; chi phí nằm trong dự kiến ~$13.6/tháng.
**Bằng chứng:** ảnh dữ liệu sau redeploy, ảnh trang Budgets.

### Mẫu ghi kết quả

Copy bảng này vào báo cáo nhóm và điền:

| # | Người thực hiện | Thời điểm (GMT+7) | Kết quả | Bằng chứng | Ghi chú |
| --- | --- | --- | --- | --- | --- |
| N1 | | | ⬜ Đạt / ⬜ Không đạt | | |
| N2 | | | ⬜ Đạt / ⬜ Không đạt | | |
| N3 | | | ⬜ Đạt / ⬜ Không đạt | | |
| N4 | | | ⬜ Đạt / ⬜ Không đạt | | |
| N5 | | | ⬜ Đạt / ⬜ Không đạt | | |
| N6 | | | ⬜ Đạt / ⬜ Không đạt | | |

### Khi cần lấy log (chỉ đọc)

Instance **không mở cổng 22**, nên dùng **Systems Manager → Run Command → Run command**:

- Document: **`AWS-RunShellScript`** (không phải `AWS-RunRemoteScript`).
- Target: instance có tag `Name=smartedu-app`.
- Commands:

```bash
sudo docker ps -a
sudo docker logs --tail 100 smartedu
sudo tail -n 100 /var/log/aws/codedeploy-agent/codedeploy-agent.log
sudo find /opt/codedeploy-agent/deployment-root -name scripts.log -mmin -120 -exec tail -n 80 {} \;
```

Gửi output cho nhóm trưởng kèm deployment ID. **Không** chạy lệnh xóa volume, reset database hay terminate instance.

## 💰 Chi phí

Ước tính cho `ap-southeast-2`, chạy liên tục 730 giờ/tháng:

| Khoản | USD/tháng |
| --- | --- |
| EC2 t3.micro | ~7.59 |
| EBS gp3 20 GB + 10 GB | ~2.40 |
| 1 public IPv4 | ~3.65 |
| S3 artifact, CodePipeline, CodeDeploy, CloudFormation, SSM, SNS, Budgets | ~0 trong hạn mức |
| **Tổng** | **~13.6** |

Public IPv4 bị tính **cả khi instance đang chạy bình thường**; không dùng Elastic IP để tránh địa chỉ thứ hai. Ngân sách `$1` và `$5` gửi cảnh báo qua SNS tới `NotificationEmail`.

## ⛔ Phần chưa làm

- **Không có** QR động, camera, GPS, nhận diện khuôn mặt hay chống gian lận theo thiết bị/IP. Điểm danh chỉ là bấm một lần khi buổi mở.
- **Không có** mượn/trả online phía Sinh viên; mọi thao tác mượn/trả do Admin ghi nhận tại quầy.
- **Không có** tiền phạt, đặt trước sách, gợi ý sách, email/SES, thông báo trong app.
- **Chưa có** quên/đặt lại mật khẩu, xác minh email, đăng nhập mạng xã hội.
- **Chưa có** mobile/tablet; giao diện chỉ thiết kế cho desktop 1440 × 1024.
- **Chưa dùng** RDS PostgreSQL, Cognito, S3 cho file người dùng, CloudWatch alarm/nâng cao, backup tự động, CI/CD nhiều môi trường.
- **Chưa bật** HTTPS/CloudFront cho tới khi AWS xác minh tài khoản.
- **Chưa có** màn hình khôi phục bản ghi đã xóa; email/MSSV/mã sách đã dùng vẫn giữ tính duy nhất trong lịch sử.

Chi tiết lý do và nơi mở rộng: [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md).

## 📚 Tài liệu liên quan

| File | Nội dung |
| --- | --- |
| [LOCAL_SETUP.md](LOCAL_SETUP.md) | Chạy local, tài khoản demo, biến môi trường, lệnh kiểm tra |
| [docs/AWS_DEPLOY_GUIDE.md](docs/AWS_DEPLOY_GUIDE.md) | Hướng dẫn deploy chi tiết, xử lý lỗi, chi phí, dọn dẹp |
| [docs/AWS_MIGRATION.md](docs/AWS_MIGRATION.md) | Lộ trình chuyển sang RDS/Cognito/S3, phần phải sửa khi lên production |
| [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md) | Chức năng đã có, phần hoãn, bằng chứng kiểm thử |
| [docs/SCHEMA.md](docs/SCHEMA.md) | Thiết kế bảng, khóa ngoại, unique constraint |
| [docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md) | Kịch bản trình bày demo local |
| [PROGRESS.md](PROGRESS.md) / [TODO.md](TODO.md) | Nhật ký triển khai và việc tiếp theo |

---

<p align="center">SmartEdu · Đề tài Điện toán đám mây · Demo local và AWS single-instance</p>
