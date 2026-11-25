# Hướng dẫn triển khai AWS thử nghiệm — SmartEdu

**Trạng thái: CHƯA deploy.** Tài liệu này mô tả phần source/IaC/pipeline đã chuẩn bị trên nhánh `aws-deploy` và các bước cần làm khi bạn sẵn sàng bật tài nguyên AWS. Chưa có stack, pipeline hay tài nguyên nào được tạo trong phiên chuẩn bị.

## 1. Phạm vi đã chốt

- Tài khoản AWS **Free plan còn credit**; chấp nhận dùng credit trong khoảng 6 tháng.
- Region là **region Free plan của tài khoản**, hiện tại là Sydney **`ap-southeast-2`**. Console, connection, SSM parameter và stack phải cùng region này. Nếu tài khoản của bạn bị gắn region khác, thay `ap-southeast-2` bằng region đó trong mọi lệnh dưới đây.
- **Không dùng ECS/Fargate/ALB/RDS.** Ứng dụng chạy bằng Docker trên **một EC2 t3.micro**; SQLite nằm trên EBS gắn vào instance.
- HTTPS qua **CloudFront** dùng chứng chỉ mặc định `*.cloudfront.net` khi tài khoản đã được AWS xác minh cho CloudFront. Nếu chưa, đặt `EnableCloudFront=false` để chạy HTTP trực tiếp trên EC2 public DNS; đây là chế độ demo tạm, không dùng cho production.
- CI/CD: **CodePipeline → CodeBuild → CodeDeploy**. Image đẩy lên **ECR private cùng region**.

### CloudFront verification không phải xác nhận SNS

Email SNS trong Gmail chỉ xác nhận subscription nhận cảnh báo AWS Budgets. Nó **không** xác minh tài khoản AWS cho CloudFront. Lỗi `Your account must be verified before you can add new CloudFront resources` là kiểm tra riêng của CloudFront cho tài khoản mới; cách xử lý là mở AWS Support case và gửi kèm nguyên văn lỗi + Request ID. Trong lúc chờ, dùng `EnableCloudFront=false` để tiếp tục deploy demo. Sau khi AWS xác minh, cập nhật stack với `EnableCloudFront=true` để bật HTTPS.

### Tại sao không dùng ECR Public và `us-east-1`

Khi tạo stack ở `ap-southeast-2`, CloudFormation báo `Template format error: Unrecognized resource types: [AWS::ECR::PublicRepository]`. Resource CloudFormation `AWS::ECR::PublicRepository` chỉ được hỗ trợ ở `us-east-1`, nhưng popup của tài khoản xác nhận Free plan bị gắn với Sydney; muốn dùng region khác phải nâng lên Paid plan. Vì mục tiêu là không tốn chi phí ngoài credit, phương án đã đổi sang **ECR private ngay tại Sydney** — vẫn nằm trong dịch vụ Free plan. ECR private có 500 MB/tháng miễn phí trong 12 tháng; image này nằm trong hạn mức đó hoặc chỉ hơn vài cent mỗi tháng.

## 2. File đã thêm/cập nhật

| File | Vai trò |
| --- | --- |
| `Dockerfile`, `.dockerignore` | Build Node 24 multi-stage; runtime chạy migrate rồi server, healthcheck `/api/health`; không đóng gói `.env`, `.data`, secrets |
| `buildspec.yml` | typecheck → lint → 13 test → build → docker build/push **ECR private**; artifact chứa `appspec.yml` và script deploy |
| `appspec.yml`, `scripts/deploy/*.sh` | CodeDeploy dừng container cũ, login/pull image từ ECR private, ghi env runtime, khởi động và kiểm tra health |
| `infra/cloudformation/smartedu.yaml` | VPC/subnet/SG, EC2 + EBS, **ECR private**, S3 artifact, CloudFront, IAM, CodeBuild/CodeDeploy/Pipeline, SNS + 2 AWS Budgets |
| `db/admin.ts` | Tạo Admin đầu tiên từ biến môi trường; **không chạy seed demo trên production** |
| `docs/AWS_DEPLOY_GUIDE.md` | File này |

## 3. Chi phí ước tính (`ap-southeast-2`, 2026)

| Khoản | Ước tính/tháng |
| --- | --- |
| EC2 t3.micro (730 giờ) | ~$7.59 |
| EBS gp3 20 GB (root) + 10 GB (data) | ~$2.40 |
| 1 public IPv4 đang dùng | ~$3.65 |
| ECR private, S3 artifact, CloudFront, CodeBuild 100 phút, CodePipeline 1 pipeline, CloudWatch, Budgets, SNS | ~$0 trong hạn mức miễn phí hiện hành |
| **Tổng** | **~$13.6/tháng**, cộng nhiều nhất vài cent nếu image vượt 500 MB |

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

2. Trong AWS Console → **CodePipeline → Settings → Connections**, chọn region `ap-southeast-2`, tạo GitHub connection, chấp nhận quyền và copy ARN (dạng `arn:aws:codeconnections:ap-southeast-2:...`). Nếu bạn đã tạo connection ở region khác, tạo lại ở Sydney; stack không dùng được connection ở region khác.
3. Cài AWS CLI nếu máy chưa có, rồi chạy `aws configure` với quyền tạo EC2/IAM/S3/CodePipeline/CodeBuild/CodeDeploy/CloudFront/Budgets. Không commit credentials vào repo.
4. Chọn email nhận cảnh báo chi phí; bạn sẽ cần xác nhận link trong email SNS.

### 4.2 Tạo SSM parameters cho Admin

Tạo **trước khi tạo stack** là được, vì template chỉ định nghĩa `/smartedu/app-origin`, không định nghĩa hai tham số Admin. Thay giá trị bằng tài khoản thật của bạn; không ghi vào file:

```bash
aws ssm put-parameter --region ap-southeast-2 --name /smartedu/admin-email \
  --type String --value 'admin@cua-ban.example'

aws ssm put-parameter --region ap-southeast-2 --name /smartedu/admin-password \
  --type SecureString --value 'MatKhauDaiTu8KyTuTroLen'
```

Nếu bạn đã tạo hai tham số này ở region khác, tạo lại ở `ap-southeast-2`. Script `03-application-start.sh` sẽ đọc hai tham số này trong cùng region và gọi `db/admin.js` bên trong container. Nếu chưa có tham số, deployment vẫn tiếp tục nhưng chưa có tài khoản Admin.

### 4.3 Tạo stack

Quan trọng: chọn **Sydney (`ap-southeast-2`)** ở góc phải Console rồi upload file `infra/cloudformation/smartedu.yaml` **mới nhất** (bản đã đổi sang `AWS::ECR::Repository`). Nếu dùng CLI:

```bash
aws cloudformation deploy \
  --region ap-southeast-2 \
  --stack-name smartedu-demo \
  --template-file infra/cloudformation/smartedu.yaml \
  --capabilities CAPABILITY_IAM \
  --parameter-overrides \
      GitHubConnectionArn='ARN_CONNECTION_UA' \
      GitHubOwner='Gia-Thinh' \
      GitHubRepo='10---DTDM' \
      GitHubBranch='aws-deploy' \
      NotificationEmail='email@cua-ban.example' \
      EnableCloudFront='false'
```

Trên Console, tham số `EnableCloudFront` mặc định là `false`, nên stack vẫn tạo được khi tài khoản chưa được xác minh cho CloudFront; dịch vụ sẽ chạy HTTP trên `InstancePublicDns`. Sau khi AWS Support xác minh, chạy **Update stack** với `EnableCloudFront=true` để bật HTTPS qua CloudFront.

Tick capability **IAM** khi dùng Console. Sau khi stack xong: vào email xác nhận subscription SNS, rồi xem tab **Outputs** để lấy `SiteUrl`, `InstancePublicDns` và `ImageRepositoryUri`.

Nếu gặp lỗi `Policy arn:aws:iam::aws:policy/AWSCodeDeployRole does not exist or is not attachable`, bạn đang dùng template cũ. ARN đúng là `arn:aws:iam::aws:policy/service-role/AWSCodeDeployRole` (có `service-role/`). Hãy upload lại file mới. Stack đã chuyển sang `ROLLBACK_COMPLETE` không update được: đợi rollback kết thúc, **Delete stack**, rồi Create stack lại từ đầu.

Nếu gặp lỗi `Encountered unsupported properties in {/Budget}: [Amount]`, template cũ đặt `Amount` trực tiếp trong `Budget`. Bản mới dùng `Budget.BudgetLimit.Amount` kèm `Unit: USD`. Cũng cần xóa stack đã rollback rồi tạo lại.

Nếu gặp lỗi `AWS CodeBuild curated image is not supported for projects with environment type LINUX_CONTAINER and compute type BUILD_GENERAL1_SMALL`, template cũ dùng image `amazonlinux2023-x86_64-standard:5.0`. Bản mới dùng `aws/codebuild/standard:7.0` — Ubuntu 22.04, có Node 24 mặc định và hỗ trợ `LINUX_CONTAINER` + `BUILD_GENERAL1_SMALL`.

Nếu pipeline báo `Error calling startBuild: Cannot have more than 0 builds in queue for the account` (`AccountLimitExceededException`), đây là **quota CodeBuild của tài khoản bằng 0**, không phải lỗi template hay mã nguồn. Build chưa hề chạy nên không có log CodeBuild. Cách xử lý:

1. Vào **Service Quotas → AWS services → CodeBuild**, kiểm tra quota **Concurrent builds** / **Builds in queue**. Nếu là 0, chọn **Request quota increase** lên tối thiểu 1.
2. Nếu không thấy quota hoặc yêu cầu bị từ chối, mở **AWS Support case** (Account and billing hoặc Service Quotas) với nội dung: tài khoản mới dùng Free plan, cần bật CodeBuild và tăng quota builds-in-queue từ 0 lên 1 tại `ap-southeast-2`; gửi kèm nguyên văn lỗi và Request ID.
3. Sau khi AWS xác nhận, quay lại CodePipeline bấm **Release change**. Không cần tạo lại stack.

### 4.4 Kiểm tra sau deploy

1. Pipeline chạy tự động khi push lên `aws-deploy`. Xem log CodeBuild nếu có lỗi; lỗi ECR login thường do region/connection sai hoặc role CodeBuild thiếu quyền.
2. Mở `SiteUrl/api/health` → phải trả `{"status":"ok","database":true}`.
3. Mở `SiteUrl`, đăng nhập bằng Admin đã khai báo ở SSM. Không có sinh viên/sách mẫu vì không chạy seed.
4. Tạo thử một lớp, một sinh viên, một buổi điểm danh và một lượt mượn/trả để kiểm tra ghi dữ liệu.
5. Chạy lại pipeline hoặc restart container; kiểm tra dữ liệu vẫn còn (volume `/var/lib/smartedu`).
6. Vào **Billing → Budgets** xác nhận hai budget `$1` và `$5` đang active.

## 5. Điểm còn hạn chế

- **Chưa deploy thật**, chưa có bằng chứng chạy trên AWS. Máy chuẩn bị cũng chưa có AWS CLI hoặc `~/.aws`.
- Image nằm ở **ECR private** trong cùng tài khoản/region; EC2 kéo image bằng instance role. Không public pull, nhưng vẫn không đưa secret hay dữ liệu người dùng thật vào image.
- Repository ECR phải **rỗng** thì CloudFormation mới xóa được stack. Xóa image trước khi xóa stack (xem mục 6).
- CloudFront origin là public DNS của EC2; **không stop/start instance** nếu không muốn đổi origin. Muốn tiết kiệm khi nghỉ demo thì xóa stack (và chấp nhận mất dữ liệu trên EBS) hoặc stop instance rồi cập nhật lại origin.
- Rate limiter vẫn nằm trong memory của một tiến trình; kiến trúc này chỉ đúng với **một instance**.
- Chưa có backup tự động, custom domain, WAF, ECS, PostgreSQL/RDS, Cognito hay S3 storage adapter. Xem `docs/AWS_MIGRATION.md` cho lộ trình dài hạn.

## 6. Dọn dẹp để tránh tính tiền

```bash
aws ecr batch-delete-image --region ap-southeast-2 \
  --repository-name smartedu --image-ids imageTag=latest

aws cloudformation delete-stack --region ap-southeast-2 --stack-name smartedu-demo
```

Nếu `delete-stack` báo repository không rỗng, xóa hết image/tag trong Console ECR rồi chạy lại lệnh xóa stack. Sau đó kiểm tra EC2 → Volumes và EC2 → Elastic IPs (nếu từng tạo thủ công) để chắc không còn tài nguyên sót. Xóa bucket artifact nếu CloudFormation không xóa do bucket còn object.
