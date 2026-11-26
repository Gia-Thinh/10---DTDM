# Hướng dẫn triển khai AWS thử nghiệm — SmartEdu

**Trạng thái: đang triển khai.** Stack `smartedu-demo` đã tạo được ở `ap-southeast-2`. Pipeline hiện được chuyển sang luồng **Source → Deploy**: CodeDeploy nhận source từ GitHub, copy lên EC2 và **build Docker image ngay trên instance**. Không dùng CodeBuild trong luồng chính vì tài khoản Free plan mới có quota CodeBuild bằng 0.

## 1. Phạm vi đã chốt

- Tài khoản AWS **Free plan còn credit**; chấp nhận dùng credit trong khoảng 6 tháng.
- Region là **region Free plan của tài khoản**, hiện tại là Sydney **`ap-southeast-2`**. Console, connection, SSM parameter và stack phải cùng region này.
- **Không dùng ECS/Fargate/ALB/RDS.** Ứng dụng chạy bằng Docker trên **một EC2 t3.micro**; SQLite nằm trên EBS gắn vào instance.
- HTTPS qua **CloudFront** dùng chứng chỉ mặc định `*.cloudfront.net` khi tài khoản đã được AWS xác minh cho CloudFront. Nếu chưa, đặt `EnableCloudFront=false` để chạy HTTP trực tiếp trên EC2 public DNS; đây là chế độ demo tạm, không dùng cho production.
- CI/CD: **CodePipeline → CodeDeploy**. CodeDeploy copy source lên EC2; instance tự chạy `docker build` và `docker run`. Deploy lần đầu chậm hơn (khoảng 5–15 phút trên t3.micro) nhưng không cần CodeBuild hay ECR.
- Template vẫn giữ resource **ECR private và CodeBuild ở trạng thái không dùng** để có thể bật lại sau này. Chúng không phát sinh chi phí khi không có build/image; pipeline hiện tại không gọi chúng.

### Vì sao không dùng CodeBuild

Tài khoản mới có thể bị quota **CodeBuild builds-in-queue = 0**. Khi pipeline gọi CodeBuild, AWS trả về:

```text
Cannot have more than 0 builds in queue for the account
AccountLimitExceededException
```

Build chưa hề chạy nên không có log. Cách xử lý là mở AWS Support case xin bật CodeBuild/tăng quota. Trong lúc chờ, luồng build trên EC2 cho phép deploy ngay mà không phụ thuộc quota này.

### CloudFront verification không phải xác nhận SNS

Email SNS trong Gmail chỉ xác nhận subscription nhận cảnh báo AWS Budgets. Nó **không** xác minh tài khoản AWS cho CloudFront. Lỗi `Your account must be verified before you can add new CloudFront resources` là kiểm tra riêng của CloudFront cho tài khoản mới; cách xử lý là mở AWS Support case và gửi kèm nguyên văn lỗi + Request ID. Trong lúc chờ, dùng `EnableCloudFront=false` để tiếp tục deploy demo. Sau khi AWS xác minh, cập nhật stack với `EnableCloudFront=true` để bật HTTPS.

## 2. File đã thêm/cập nhật

| File | Vai trò |
| --- | --- |
| `Dockerfile`, `.dockerignore` | Build Node 24 multi-stage; runtime chạy migrate rồi server, healthcheck `/api/health`; không đóng gói `.env`, `.data`, secrets |
| `appspec.yml`, `scripts/deploy/*.sh` | CodeDeploy copy source vào `/opt/smartedu/app`, tạo swap, build image trên EC2, thay container, chạy Admin bootstrap và kiểm tra health |
| `infra/cloudformation/smartedu.yaml` | VPC/subnet/SG, EC2 + EBS, S3 artifact, CloudFront tùy chọn, IAM, CodeDeploy/Pipeline, SNS + 2 AWS Budgets; ECR/CodeBuild để tùy chọn |
| `buildspec.yml` | Buildspec CodeBuild cũ, **không được pipeline hiện tại dùng**; giữ để tham khảo nếu sau này bật lại CodeBuild |
| `db/admin.ts` | Tạo Admin đầu tiên từ biến môi trường; **không chạy seed demo trên production** |
| `docs/AWS_DEPLOY_GUIDE.md` | File này |

## 3. Chi phí ước tính (`ap-southeast-2`, 2026)

| Khoản | Ước tính/tháng |
| --- | --- |
| EC2 t3.micro (730 giờ) | ~$7.59 |
| EBS gp3 20 GB (root) + 10 GB (data) | ~$2.40 |
| 1 public IPv4 đang dùng | ~$3.65 |
| S3 artifact, CloudFront, CodePipeline 1 pipeline, CloudWatch, Budgets, SNS | ~$0 trong hạn mức miễn phí hiện hành |
| **Tổng** | **~$13.6/tháng** |

Lưu ý quan trọng:

- Public IPv4 được tính tiền **dù gắn vào instance đang chạy**. Tắt instance thì địa chỉ tự động được trả, chi phí IP ngừng; nhưng EBS vẫn tính cho đến khi xóa volume/stack.
- Không dùng Elastic IP trong template chính vì sẽ cộng thêm ~$3.65/tháng cho địa chỉ thứ hai.
- Build trên t3.micro dùng CPU/RAM của chính instance và có thể chậm; template tạo sẵn 2 GiB swap để tránh hết bộ nhớ. Nếu thường xuyên build nặng, đổi `InstanceType` sang `t3.small` (tăng ~$7.30/tháng).
- CloudFormation đặt `DeleteOnTermination: true` cho cả hai volume: xóa stack sẽ xóa dữ liệu. Sao lưu bằng EBS snapshot trước khi xóa nếu cần giữ.

## 4. Các bước triển khai

### 4.1 Chuẩn bị

1. Push nhánh `aws-deploy` lên GitHub:

   ```bash
   git push -u origin aws-deploy
   ```

2. Trong AWS Console → **CodePipeline → Settings → Connections**, chọn region `ap-southeast-2`, tạo GitHub connection, chấp nhận quyền và copy ARN (dạng `arn:aws:codeconnections:ap-southeast-2:...`). Connection phải ở cùng region với stack.
3. Chọn email nhận cảnh báo chi phí; bạn sẽ cần xác nhận link trong email SNS.

### 4.2 Tạo SSM parameters cho Admin

Tạo **trước khi deploy** để lần deploy đầu tiên có thể tạo Admin. Template chỉ định nghĩa `/smartedu/app-origin`, không định nghĩa hai tham số Admin. Thay giá trị bằng tài khoản thật; không ghi vào file:

```bash
aws ssm put-parameter --region ap-southeast-2 --name /smartedu/admin-email \
  --type String --value 'admin@cua-ban.example'

aws ssm put-parameter --region ap-southeast-2 --name /smartedu/admin-password \
  --type SecureString --value 'MatKhauDaiTu8KyTuTroLen'
```

Script `03-application-start.sh` đọc hai tham số này trong cùng region và gọi `db/admin.js` bên trong container. Nếu chưa có tham số, deployment vẫn tiếp tục nhưng chưa có tài khoản Admin.

### 4.3 Cập nhật stack

Stack đã tồn tại, nên **Update stack** với template mới nhất; không cần tạo lại nếu stack đang ở trạng thái ổn định. Chọn **Sydney (`ap-southeast-2`)** và upload `infra/cloudformation/smartedu.yaml`.

Nếu dùng CLI:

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

Trên Console, tham số `EnableCloudFront` mặc định là `false`, nên stack vẫn cập nhật được khi tài khoản chưa được xác minh cho CloudFront; dịch vụ chạy HTTP trên `InstancePublicDns`. Sau khi AWS Support xác minh, chạy **Update stack** với `EnableCloudFront=true` để bật HTTPS.

Tick capability **IAM** khi dùng Console. Sau khi stack xong, xem tab **Outputs** để lấy `SiteUrl` và `InstancePublicDns`.

Nếu stack đang ở `ROLLBACK_COMPLETE`, CloudFormation không update được: đợi rollback kết thúc, **Delete stack**, rồi Create stack lại từ đầu bằng template mới.

### 4.4 Chạy pipeline và kiểm tra

1. Vào **CodePipeline → smartedu-pipeline**, bấm **Release change**. Pipeline chỉ còn **Source** và **Deploy**; không còn stage Build.
2. Stage **Source** phải xanh. Nếu đỏ, kiểm tra GitHub connection đã **Available** chưa.
3. Stage **Deploy** chạy CodeDeploy. Lần đầu có thể mất 5–15 phút vì EC2 phải `npm ci`, build TypeScript/Vite và build Docker image. Theo dõi **CodeDeploy → Applications → smartedu-app → Deployments**.
4. Khi Deploy xanh, mở `SiteUrl/api/health` → phải trả `{"status":"ok","database":true}`.
5. Mở `SiteUrl`, đăng nhập bằng Admin đã khai báo ở SSM. Không có sinh viên/sách mẫu vì không chạy seed.
6. Tạo thử một lớp, một sinh viên, một buổi điểm danh và một lượt mượn/trả để kiểm tra ghi dữ liệu.
7. Chạy lại pipeline hoặc restart container; kiểm tra dữ liệu vẫn còn (volume `/var/lib/smartedu`).
8. Vào **Billing → Budgets** xác nhận hai budget `$1` và `$5` đang active.

### 4.5 Khi Deploy đỏ

Mở **CodeDeploy → Deployments → deployment gần nhất → Events** để xem hook nào lỗi. Nếu cần vào EC2, dùng **SSM Session Manager** thay vì EC2 Instance Connect: Security Group không mở port 22, nhưng instance role đã có `AmazonSSMManagedInstanceCore`. Trong **EC2 → Connect**, chọn thẻ **SSM Session Manager** → **Connect**.

Các lỗi thường gặp:

- **ApplicationStop failed sau 0 giây và không có `/opt/codedeploy-agent`**: CodeDeploy agent **chưa được cài**. Userdata cũ dùng installer `latest/` (agent 1.8 cần Ruby) và có thể đã dừng trước khi cài agent trên AL2023. Cài agent 2.x thủ công bằng **Systems Manager → Run Command → AWS-RunShellScript**:

  ```bash
  set -euxo pipefail
  # AL2023 ships curl-minimal; installing "curl" conflicts with it.
  sudo dnf install -y docker wget unzip
  sudo systemctl enable --now docker
  sudo wget -q https://aws-codedeploy-ap-southeast-2.s3.ap-southeast-2.amazonaws.com/latestv2/install -O /tmp/codedeploy-install
  sudo chmod +x /tmp/codedeploy-install
  sudo /tmp/codedeploy-install auto
  sudo systemctl enable --now codedeploy-agent
  sudo mkdir -p /opt/smartedu
  echo "AWS_REGION=ap-southeast-2" | sudo tee /opt/smartedu/deploy.env
  sudo systemctl status codedeploy-agent --no-pager
  ```

  Sau đó kiểm tra `/var/log/aws/codedeploy-agent/codedeploy-agent.log` và chờ agent đăng ký với CodeDeploy. Template mới đã thêm managed policy `AmazonEC2RoleforAWSCodeDeploy` cho instance role và dùng installer `latestv2` cho instance tạo mới.

- **No instances available**: CodeDeploy agent chưa đăng ký. Kiểm tra trên EC2 bằng SSM Session Manager:

  ```bash
  sudo systemctl status codedeploy-agent --no-pager
  sudo tail -n 50 /var/log/aws/codedeploy-agent/codedeploy-agent.log
  sudo tail -n 50 /var/log/cloud-init-output.log
  ```

- **Agent đã cài nhưng `ApplicationStop` vẫn lỗi**: kiểm tra `/var/log/aws/codedeploy-agent/codedeploy-agent.log`. Nếu agent còn trỏ tới deployment cũ, dùng group `smartedu-ec2-v2` (template mới) và bấm **Release change**, không **Retry deployment** cũ.
- **`/opt/smartedu/deploy.env` is missing**: userdata chưa chạy xong hoặc lỗi trước bước ghi file. Xem `cloud-init-output.log`; có thể phải thay instance hoặc chạy lại userdata.
- **Docker build lỗi hoặc bị kill**: kiểm tra swap và RAM:

  ```bash
  swapon --show
  free -h
  sudo docker logs --tail 100 smartedu
  ```

  Script `01-before-install.sh` tạo swap 2 GiB nếu chưa có. Nếu vẫn hết RAM, đổi `InstanceType` sang `t3.small`.
- **Health check fail**: xem log container và biến môi trường:

  ```bash
  sudo docker ps -a
  sudo docker logs --tail 100 smartedu
  sudo cat /opt/smartedu/smartedu.env
  ```

- **CodeBuild quota error**: chỉ xuất hiện nếu pipeline cũ vẫn còn stage Build. Cập nhật stack bằng template mới để bỏ stage này, hoặc mở AWS Support case xin tăng quota CodeBuild.

## 5. Điểm còn hạn chế

- Build chạy trên chính EC2 nên deploy chậm hơn CodeBuild và dùng CPU/RAM của instance; swap giúp tránh OOM nhưng không nhanh hơn.
- Image không còn nằm trong ECR; mỗi lần deploy instance build lại từ source. ECR/CodeBuild trong template là tùy chọn, không dùng.
- CloudFront origin là public DNS của EC2; **không stop/start instance** nếu không muốn đổi origin. Muốn tiết kiệm khi nghỉ demo thì xóa stack (và chấp nhận mất dữ liệu trên EBS) hoặc stop instance rồi cập nhật lại origin.
- Rate limiter nằm trong memory của một tiến trình; kiến trúc này chỉ đúng với **một instance**.
- Chưa có backup tự động, custom domain, WAF, ECS, PostgreSQL/RDS, Cognito hay S3 storage adapter. Xem `docs/AWS_MIGRATION.md` cho lộ trình dài hạn.

## 6. Dọn dẹp để tránh tính tiền

```bash
aws cloudformation delete-stack --region ap-southeast-2 --stack-name smartedu-demo
```

Sau đó kiểm tra EC2 → Volumes và EC2 → Elastic IPs (nếu từng tạo thủ công) để chắc không còn tài nguyên sót. Xóa bucket artifact nếu CloudFormation không xóa do bucket còn object.
