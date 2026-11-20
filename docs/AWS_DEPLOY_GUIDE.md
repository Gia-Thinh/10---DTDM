# Hướng dẫn triển khai AWS thử nghiệm — SmartEdu

**Trạng thái: CHƯA deploy.** Tài liệu này mô tả phần source/IaC/pipeline đã chuẩn bị trên nhánh `aws-deploy` và các bước cần làm khi bạn sẵn sàng bật tài nguyên AWS. Chưa có stack, pipeline hay tài nguyên nào được tạo trong phiên chuẩn bị.

## 1. Phạm vi đã chốt

- Tài khoản AWS **Free plan còn credit**; chấp nhận dùng credit trong khoảng 6 tháng.
- Region **us-east-1** (bắt buộc: ECR Public, CodeStar connection và template được viết cho region này).
- **Không dùng ECS/Fargate/ALB/RDS.** Ứng dụng chạy bằng Docker trên **một EC2 t3.micro**; SQLite nằm trên EBS gắn vào instance.
- HTTPS qua **CloudFront** dùng chứng chỉ mặc định `*.cloudfront.net`; chưa cần domain riêng.
- CI/CD: **CodePipeline → CodeBuild → CodeDeploy**. Image đẩy lên **ECR Public** (hạn mức miễn phí 50 GB/tháng).

## 2. File đã thêm/cập nhật

| File | Vai trò |
| --- | --- |
| `Dockerfile`, `.dockerignore` | Build Node 24 multi-stage; runtime chạy migrate rồi server, healthcheck `/api/health`; không đóng gói `.env`, `.data`, secrets |
| `buildspec.yml` | typecheck → lint → 13 test → build → docker build/push ECR Public; artifact chứa `appspec.yml` và script deploy |
| `appspec.yml`, `scripts/deploy/*.sh` | CodeDeploy dừng container cũ, kéo image mới, ghi env runtime, khởi động và kiểm tra health |
| `infra/cloudformation/smartedu.yaml` | VPC/subnet/SG, EC2 + EBS, ECR Public, S3 artifact, CloudFront, IAM, CodeBuild/CodeDeploy/Pipeline, SNS + 2 AWS Budgets |
| `db/admin.ts` | Tạo Admin đầu tiên từ biến môi trường; **không chạy seed demo trên production** |
| `docs/AWS_DEPLOY_GUIDE.md` | File này |

## 3. Chi phí ước tính (us-east-1, 2026)

| Khoản | Ước tính/tháng |
| --- | --- |
| EC2 t3.micro (730 giờ) | ~$7.59 |
| EBS gp3 20 GB (root) + 10 GB (data) | ~$2.40 |
| 1 public IPv4 đang dùng | ~$3.65 |
| ECR Public, S3 artifact, CloudFront, CodeBuild 100 phút, CodePipeline 1 pipeline, CloudWatch, Budgets, SNS | $0 trong hạn mức miễn phí hiện hành |
| **Tổng** | **~$13.6/tháng** |

Lưu ý quan trọng:

- Public IPv4 được tính tiền **dù gắn vào instance đang chạy** (quy định từ 01/02/2024). Tắt instance thì địa chỉ tự động được trả, chi phí IP ngừng; nhưng EBS vẫn tính cho đến khi xóa volume/stack.
- Không dùng Elastic IP trong template chính vì sẽ cộng thêm ~$3.65/tháng cho địa chỉ thứ hai.
- Đổi `InstanceType` sang `t3.small` nếu demo bị nghẽn bộ nhớ; chi phí tăng ~$7.30/tháng.
- CloudFormation đặt `DeleteOnTermination: true` cho cả hai volume: xóa stack sẽ xóa dữ liệu. Sao lưu bằng EBS snapshot trước khi xóa nếu cần giữ.

## 4. Các bước triển khai (khi bạn đồng ý deploy)

### 4.1 Chuẩn bị

1. Đẩy nhánh lên GitHub (phiên chuẩn bị **chưa push**):

   ```bash
   git push -u origin aws-deploy
   ```

2. Trong AWS Console → **CodePipeline → Settings → Connections**, chọn region `us-east-1`, tạo GitHub connection, chấp nhận quyền và copy ARN (dạng `arn:aws:codeconnections:us-east-1:...`).
3. Cài AWS CLI nếu máy chưa có, rồi chạy `aws configure` với quyền tạo EC2/IAM/S3/CodePipeline/CodeBuild/CodeDeploy/CloudFront/Budgets. Không commit credentials vào repo.
4. Chọn email nhận cảnh báo chi phí; bạn sẽ cần xác nhận link trong email SNS.

### 4.2 Tạo SSM parameters cho Admin

Chạy **sau khi stack tồn tại** và **trước lần pipeline đầu tiên**, thay giá trị bằng tài khoản thật của bạn (không ghi vào file):

```bash
aws ssm put-parameter --region us-east-1 --name /smartedu/admin-email \
  --type String --value 'admin@cua-ban.example'

aws ssm put-parameter --region us-east-1 --name /smartedu/admin-password \
  --type SecureString --value 'MatKhauDaiTu8KyTuTroLen'
```

Script `03-application-start.sh` sẽ đọc hai tham số này và gọi `db/admin.js` bên trong container. Nếu chưa có tham số, deployment vẫn tiếp tục nhưng chưa có tài khoản Admin.

### 4.3 Tạo stack

```bash
aws cloudformation deploy \
  --region us-east-1 \
  --stack-name smartedu-demo \
  --template-file infra/cloudformation/smartedu.yaml \
  --capabilities CAPABILITY_IAM \
  --parameter-overrides \
      GitHubConnectionArn='ARN_CONNECTION_UA' \
      GitHubOwner='Gia-Thinh' \
      GitHubRepo='10---DTDM' \
      GitHubBranch='aws-deploy' \
      NotificationEmail='email@cua-ban.example'
```

Sau khi stack xong: vào email xác nhận subscription SNS, rồi xem tab **Outputs** để lấy `SiteUrl` và `InstancePublicDns`.

### 4.4 Kiểm tra sau deploy

1. Pipeline chạy tự động khi push lên `aws-deploy`. Xem log CodeBuild nếu có lỗi; riêng lỗi ECR login thường do connection/region sai.
2. Mở `SiteUrl/api/health` → phải trả `{"status":"ok","database":true}`.
3. Mở `SiteUrl`, đăng nhập bằng Admin đã khai báo ở SSM. Không có sinh viên/sách mẫu vì không chạy seed.
4. Tạo thử một lớp, một sinh viên, một buổi điểm danh và một lượt mượn/trả để kiểm tra ghi dữ liệu.
5. Dừng và khởi động lại instance container hoặc chạy lại pipeline; kiểm tra dữ liệu vẫn còn (volume `/var/lib/smartedu`).
6. Vào **Billing → Budgets** xác nhận hai budget `$1` và `$5` đang active.

## 5. Điểm còn hạn chế

- **Chưa deploy thật**, chưa có bằng chứng chạy trên AWS. Máy chuẩn bị cũng chưa có AWS CLI hoặc `~/.aws`.
- CloudFront origin là public DNS của EC2; **không stop/start instance** nếu không muốn đổi origin. Muốn tiết kiệm khi nghỉ demo thì xóa stack (và chấp nhận mất dữ liệu trên EBS) hoặc stop instance rồi cập nhật lại origin.
- Rate limiter vẫn nằm trong memory của một tiến trình; kiến trúc này chỉ đúng với **một instance**.
- Chưa có backup tự động, custom domain, WAF, ECS, PostgreSQL/RDS, Cognito hay S3 storage adapter. Xem `docs/AWS_MIGRATION.md` cho lộ trình dài hạn.
- Image public trên ECR Public là **có thể pull công khai**. Không đưa secret hay dữ liệu người dùng thật vào image.

## 6. Dọn dẹp để tránh tính tiền

```bash
aws cloudformation delete-stack --region us-east-1 --stack-name smartedu-demo
```

Kiểm tra trong EC2 → Volumes và EC2 → Elastic IPs (nếu từng tạo thủ công) để chắc không còn tài nguyên sót. Xóa bucket artifact nếu CloudFormation không xóa do chứa object.
