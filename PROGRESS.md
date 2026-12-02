# Tiến độ SmartEdu

Cập nhật: 01/12/2026 — giờ Việt Nam. Bổ sung A14 (thành viên/N1–N6) và A15 (bỏ Phụ lục A, đánh số lại B/C).

## A01 — Chuẩn bị source/IaC/pipeline AWS trên branch riêng — 20/11/2026

- Yêu cầu: deploy demo lên AWS với CI/CD, Billing và container management, chỉ dùng dịch vụ không tốn chi phí; người dùng đã có tài khoản AWS. Sau khi chốt, người dùng chọn: Free plan còn credit, chấp nhận dùng credit ~6 tháng, **chuẩn bị source + IaC + pipeline nhưng chưa deploy**, không bắt buộc ECS, và yêu cầu **tạo branch khác để sửa trên nhánh đó**.
- Branch: đã tạo và đang đứng ở `aws-deploy` từ `main` (HEAD trước đó `90b884c`). `main` lúc bắt đầu có 2 file tiến độ `PROGRESS.md`/`TODO.md` đã sửa từ phiên local; các file AWS mới chỉ nằm trên `aws-deploy`. Chưa push branch lên GitHub.
- Quyết định kiến trúc: Docker chạy trên **một EC2 t3.micro** (không ECS/Fargate/ALB/RDS), SQLite trên EBS gắn instance, HTTPS qua CloudFront dùng chứng chỉ mặc định, image đẩy ECR Public, pipeline CodePipeline→CodeBuild→CodeDeploy, Budgets/SNS cảnh báo $1 và $5. Region cố định `us-east-1`.
- Đã research tài liệu chính thức: Free plan hiện nay có $200 credit/6 tháng (không còn 12 tháng EC2/RDS cho tài khoản mới); ECS không thu phí điều phối nhưng Fargate/EC2 tính tiền; ECR Public 50 GB/tháng always free; CodeBuild 100 phút/tháng; CodePipeline 1 pipeline; CloudFormation 1000 handler ops; CloudWatch 10 metric/alarm; Budgets miễn phí. Public IPv4 bị tính $0.005/giờ kể cả khi gắn instance đang chạy → **bỏ Elastic IP** để tránh địa chỉ thứ hai. CodeBuild image `amazonlinux2023-x86_64-standard:5.0` đã có Node 24 mặc định; image này đã bị A05 thay bằng `aws/codebuild/standard:7.0` sau lỗi CodeBuild.
- File mới: `Dockerfile`, `.dockerignore`, `buildspec.yml`, `appspec.yml`, `scripts/deploy/00-application-stop.sh` … `04-validate-service.sh`, `infra/cloudformation/smartedu.yaml`, `db/admin.ts`, `docs/AWS_DEPLOY_GUIDE.md`. File cập nhật: `package.json` (thêm script `admin:create`), `docs/AWS_MIGRATION.md`, `docs/IMPLEMENTATION_STATUS.md`, PROGRESS/TODO.
- Template đã sửa trong lúc validate: thay `!Base64 !Sub |` bằng `Fn::Base64: !Sub |` (hai intrinsic dạng rút gọn không parse được), bỏ `OriginSSLProtocols` cho origin HTTP, dùng CloudFront origin là public DNS EC2, bỏ EIP, bật `DeleteOnTermination` cho cả hai volume, thêm SNS topic policy cho `budgets.amazonaws.com`, thêm `kms:Decrypt` để đọc SecureString, bỏ Output `ImageUri` sai vì ECR Public dùng registry alias chứ không phải account id.
- Kiểm tra đã chạy: `ruby -ryaml` parse template qua; không còn tham chiếu `ElasticIp` sót; `buildspec.yml`/`appspec.yml` không có tab; `npm run typecheck`, `npm run lint`, `npm test` (**13/13 pass**), `npm run build` đều exit 0. Máy **không có Docker** (`docker: command not found`) nên chưa build thử image; **chưa có AWS CLI và chưa có `~/.aws`** nên chưa validate/triển khai stack.
- Chi phí ước tính ~$13.6/tháng (EC2 $7.59 + EBS $2.40 + public IPv4 $3.65; các dịch vụ còn lại trong hạn free). Không có tài nguyên AWS nào được tạo; không có secret/credentials được ghi vào file.
- Lỗi/điểm còn lại: chưa test Docker build, chưa `aws cloudformation validate-template`, chưa deploy; SSM parameters `/smartedu/admin-email` và `/smartedu/admin-password` do người dùng tạo lúc deploy; GitHub connection ARN chưa có; branch chưa push; local server vẫn chạy (API PID 27306 cổng 3001, Vite PID 27307 cổng 5173; health ok, web 200) và không bị ảnh hưởng.
- Đã commit toàn bộ thay đổi trên branch `aws-deploy` (17 file); working tree sạch, **chưa push**. Không đẩy lên GitHub vì người dùng chỉ yêu cầu chuẩn bị, chưa deploy.
- Bước tiếp theo ban đầu: nếu người dùng đồng ý deploy thật → cài AWS CLI, cấu hình credentials, push `aws-deploy`, tạo GitHub connection + SSM parameters, deploy stack theo `docs/AWS_DEPLOY_GUIDE.md`, rồi kiểm tra health/login/persistence/billing. Phần ECR Public/`us-east-1` trong A01 đã bị A02 thay thế; giữ lại đây làm lịch sử, không dùng làm hướng dẫn hiện tại.

## A02 — Chuyển deploy sang region Free plan và ECR private — 24/11/2026

- Ngữ cảnh/lỗi: người dùng tạo stack trong CloudFormation Console tại `ap-southeast-2` gặp `Template format error: Unrecognized resource types: [AWS::ECR::PublicRepository]`. Popup xác nhận tài khoản Free plan bị gắn Sydney; muốn dùng `us-east-1` phải nâng Paid plan. Quyết định mới: **giữ `ap-southeast-2`, đổi sang ECR private**, không nâng Paid plan. A02 thay thế phần ECR Public/`us-east-1` của A01.
- Research: resource CloudFormation `AWS::ECR::PublicRepository` chỉ hỗ trợ `us-east-1`; ECR private có 500 MB/tháng miễn phí trong 12 tháng; EC2/EBS/S3/CloudFront/ECR/CodeBuild/CodePipeline/CodeDeploy/CloudFormation/SNS/Budgets/SSM/IAM nằm trong Free plan. Chi phí ước tính vẫn ~$13.6/tháng, cộng nhiều nhất vài cent nếu image vượt hạn lưu trữ ECR.
- File đổi: `infra/cloudformation/smartedu.yaml` (`AWS::ECR::Repository`, IAM managed policy ECR private, `ECR_REGION` lấy từ `AWS::Region`, output `ImageRepositoryUri`), `buildspec.yml` (login/push ECR private), `scripts/deploy/02-after-install.sh` (login registry suy từ `IMAGE_URI`), `scripts/deploy/03-application-start.sh`, `docs/AWS_DEPLOY_GUIDE.md`, `docs/AWS_MIGRATION.md`, `docs/IMPLEMENTATION_STATUS.md`, PROGRESS/TODO.
- Sửa thêm: `03-application-start.sh` trước đó chỉ source `image-uri.env` nên hook `ApplicationStart` không có `AWS_REGION` để đọc SSM Admin; đã thêm `source /opt/smartedu/deploy.env`.
- Kiểm tra đã chạy: `ruby -ryaml` parse 3 file YAML qua; `bash -n` cho 5 script qua; `git diff --check` qua; `npm run typecheck`, `npm run lint`, `npm run build` exit 0; `npm test` 13/13 pass; grep rà soát chỉ còn `ECR Public`/`us-east-1` trong phần giải thích lịch sử của docs, không còn trong template/buildspec/script.
- Lỗi/điểm còn lại: máy vẫn chưa có AWS CLI/`~/.aws`, chưa build Docker, chưa `aws cloudformation validate-template`, chưa deploy thật; branch `aws-deploy` vẫn chưa push. Server local cũ đã dừng, không ảnh hưởng typecheck/lint/test/build. Connection/SSM nếu đã tạo ở region khác phải tạo lại ở `ap-southeast-2`. Repository ECR phải rỗng trước khi xóa stack. Không có secret hay credential nào được ghi vào repo.
- Bước tiếp theo: trong Console chọn Sydney, upload `infra/cloudformation/smartedu.yaml` bản mới, tạo GitHub connection + SSM Admin ở Sydney, tạo stack; push `aws-deploy` để pipeline có source. Sau deploy kiểm tra `SiteUrl/api/health`, đăng nhập Admin, persistence sau restart/redeploy, Budgets và hóa đơn public IPv4.

## A03 — Sửa ARN policy của CodeDeploy sau rollback — 24/11/2026

- Lỗi người dùng gặp: resource `AWS::IAM::Role` cho CodeDeploy `CREATE_FAILED`, thông báo `Policy arn:aws:iam::aws:policy/AWSCodeDeployRole does not exist or is not attachable ... NotFound`; các resource khác bị rollback.
- Nguyên nhân: ARN managed policy viết thiếu prefix `service-role/`. Tài liệu AWS Managed Policy và hướng dẫn tạo service role CodeDeploy ghi rõ ARN đúng là `arn:aws:iam::aws:policy/service-role/AWSCodeDeployRole`. Các managed policy khác trong template (`AmazonSSMManagedInstanceCore`, `AmazonEC2ContainerRegistryReadOnly`, `CloudWatchAgentServerPolicy`, `AmazonEC2ContainerRegistryPowerUser`, `CloudWatchLogsFullAccess`) dùng ARN không có prefix và đúng.
- File đổi: `infra/cloudformation/smartedu.yaml` (sửa đúng ARN service role CodeDeploy), `docs/AWS_DEPLOY_GUIDE.md` (thêm mục xử lý lỗi và nhắc stack `ROLLBACK_COMPLETE` phải xóa rồi tạo lại), PROGRESS/TODO.
- Kiểm tra: `ruby -ryaml` parse template qua; grep xác nhận chỉ còn ARN có `service-role/` trong template; `git diff --check` qua. Không chạy lại npm test/build vì không đổi mã ứng dụng.
- Điểm còn lại: stack cũ đã rollback chưa được xóa; chưa có AWS CLI trên máy agent nên không thay người dùng xóa stack; chưa validate-template/deploy; branch `aws-deploy` chưa push.
- Bước tiếp theo: đợi rollback kết thúc, xóa stack `smartedu-demo` trong Console, upload template bản mới tại `ap-southeast-2`, tạo stack lại. Nếu gặp lỗi tiếp theo, đọc event resource đầu tiên bị `CREATE_FAILED` và sửa theo đúng ARN/tên resource.

## A04 — Sửa cấu trúc AWS Budgets — 24/11/2026

- Lỗi người dùng gặp sau khi sửa lỗi CodeDeploy: resource `AWS::Budgets::Budget` `CREATE_FAILED`, `Property validation failure: [Encountered unsupported properties in {/Budget}: [Amount]]`.
- Nguyên nhân: `Amount` bị đặt trực tiếp trong `Budget`. Theo CloudFormation Resource Specification và tài liệu `AWS::Budgets::Budget`, `Amount` nằm trong `BudgetLimit` cùng `Unit`. Đã sửa cả `LowBudget` ($1) và `HighBudget` ($5) thành `Budget.BudgetLimit: {Amount, Unit: USD}`. Không thêm `TimePeriod` vì không bắt buộc.
- Kiểm tra chủ động: tải CloudFormationResourceSpecification.json chính thức về thư mục tạm `/private/var/folders/...` (không commit), chuyển template sang JSON bằng `ruby -ryaml -rjson`, chạy script Python tạm quét toàn bộ resource: tên property, property bắt buộc và `AllowedValues`; kết quả `cfn-props-ok`. Script này chỉ là static check theo spec, không thay `aws cloudformation validate-template` hay deploy thật.
- File đổi: `infra/cloudformation/smartedu.yaml`, `docs/AWS_DEPLOY_GUIDE.md` (thêm mục xử lý lỗi Budget), PROGRESS/TODO. Không đổi mã ứng dụng nên không chạy lại npm test/build.
- Điểm còn lại: stack lại rollback; cần xóa rồi tạo mới. Chưa có AWS CLI trên máy agent, chưa validate-template/deploy; branch `aws-deploy` chưa push.
- Bước tiếp theo: người dùng xóa stack `smartedu-demo`, upload template bản mới ở `ap-southeast-2`, tạo lại stack; nếu còn lỗi, gửi event `CREATE_FAILED` đầu tiên để sửa tiếp.

## A05 — Đổi CodeBuild image — 25/11/2026

- Lỗi người dùng gặp: `AWS::CodeBuild::Project` `CREATE_FAILED`, `AWS CodeBuild curated image is not supported for projects with environment type LINUX_CONTAINER and compute type BUILD_GENERAL1_SMALL`.
- Nguyên nhân: image cũ `aws/codebuild/amazonlinux2023-x86_64-standard:5.0` không dùng được với tổ hợp `LINUX_CONTAINER` + `BUILD_GENERAL1_SMALL` trong tài khoản/region hiện tại. Đổi sang `aws/codebuild/standard:7.0` (Ubuntu 22.04): tài liệu CodeBuild xác nhận image này có Node 24 mặc định và hỗ trợ compute type nhỏ.
- File đổi: `infra/cloudformation/smartedu.yaml` (Image), `buildspec.yml` (ghi chú Node 24 theo image mới), `docs/AWS_DEPLOY_GUIDE.md` (thêm mục xử lý lỗi image), PROGRESS/TODO. Không đổi mã ứng dụng.
- Kiểm tra: parse YAML và quét property template theo resource specification đều qua (`cfn-props-ok`); grep xác nhận template dùng `aws/codebuild/standard:7.0` và buildspec ghi chú đúng image; `git diff --check` qua. Chưa thể tạo CodeBuild project thật vì không có AWS CLI/deploy.
- Điểm còn lại: stack lại rollback; phải xóa stack rồi tạo lại bằng template mới. Branch `aws-deploy` chưa push.
- Bước tiếp theo: xóa stack `smartedu-demo`, tạo lại ở `ap-southeast-2`; sau khi CodeBuild project tạo được, kiểm tra buildspec chạy `npm ci`/test/build và push ECR private.

## A06 — CloudFront verification và chế độ HTTP tạm — 25/11/2026

- Lỗi người dùng gặp: `AWS::CloudFront::Distribution` `CREATE_FAILED`, `Your account must be verified before you can add new CloudFront resources` (403, Request ID `44ce2d27-2c5f-4e6b-ba53-4adcdfd493b9`).
- Nguyên nhân: đây là bước xác minh tài khoản riêng của CloudFront cho tài khoản AWS mới, **không phải** subscription confirmation email của SNS Budgets. Xác nhận SNS trong Gmail chỉ bật cảnh báo chi phí.
- Xử lý trong template: thêm parameter `EnableCloudFront` (`'true'`/`'false'`, mặc định `'false'`), condition `CloudFrontEnabled`; resource `Distribution` chỉ tạo khi `true`. `AppOriginParameter` và output `SiteUrl` chọn `https://<cloudfront-domain>` hoặc `http://<ec2-public-dns>` theo condition. EC2 vẫn map cổng 80 → 3001, security group mở 80, nên chế độ HTTP dùng được ngay.
- `scripts/deploy/02-after-install.sh`: đặt `COOKIE_SECURE=true` khi origin là HTTPS, `false` khi là HTTP để session cookie vẫn hoạt động ở chế độ tạm. Khi bật lại CloudFront, pipeline/deploy sau sẽ tự ghi `COOKIE_SECURE=true`.
- File đổi: `infra/cloudformation/smartedu.yaml`, `scripts/deploy/02-after-install.sh`, `docs/AWS_DEPLOY_GUIDE.md`, PROGRESS/TODO. Không đổi mã ứng dụng.
- Kiểm tra: parse YAML và quét property theo resource specification qua (`cfn-props-ok`); `bash -n` hai script deploy qua; `git diff --check` qua. Chưa thể tạo stack thật vì không có AWS CLI.
- Điểm còn lại: stack hiện lại rollback do CloudFront; phải xóa stack rồi tạo lại bằng template mới. Muốn HTTPS phải mở AWS Support case xin xác minh CloudFront, sau đó update stack với `EnableCloudFront=true`.
- Bước tiếp theo: xóa stack `smartedu-demo`, tạo lại với `EnableCloudFront=false`; push `aws-deploy` để pipeline chạy; kiểm tra `SiteUrl/api/health` qua HTTP, đăng nhập Admin, persistence và Budgets.

## A07 — CodeBuild quota tài khoản bằng 0 — 25/11/2026

- Trạng thái pipeline: Source thành công (commit `f968e9d`), Build `BuildAndPushImage` thất bại, Deploy `DeployToEC2` chưa chạy.
- Lỗi Build: `Error calling startBuild: Cannot have more than 0 builds in queue for the account` (`AccountLimitExceededException`, Request ID `40e2414c-436e-4ec6-ae3a-035e860eb772`). Đây là quota CodeBuild cấp tài khoản bằng 0, thường gặp ở tài khoản AWS mới/Free plan; build chưa được khởi động nên không có log thực thi.
- Hệ quả: EC2 nhận `ERR_CONNECTION_REFUSED` trên cổng 80 vì chưa có image/container nào được deploy. Security Group và instance vẫn hoạt động (kết nối bị từ chối, không timeout).
- Kiểm tra local lại: `npm run typecheck`, `npm run lint`, `npm test` (13/13 pass), `npm run build` đều qua; `npm ci --dry-run` đọc lockfile thành công. Không phải lỗi mã nguồn.
- File đổi: `docs/AWS_DEPLOY_GUIDE.md` (mục xử lý quota CodeBuild), PROGRESS/TODO. Không đổi template hay mã ứng dụng.
- Bước tiếp theo: người dùng kiểm tra Service Quotas → CodeBuild và mở AWS Support case xin bật CodeBuild/tăng quota builds-in-queue lên 1 tại `ap-southeast-2`; sau khi được duyệt bấm **Release change**. Nếu AWS không bật, chuyển sang phương án build Docker trên EC2 qua CodeDeploy (không dùng CodeBuild).

## A08 — Build Docker trên EC2 qua CodeDeploy — 25/11/2026

- Quyết định của người dùng: chuyển hẳn sang build Docker trực tiếp trên EC2 qua CodeDeploy, chấp nhận deploy chậm, để không phụ thuộc quota CodeBuild bằng 0.
- Pipeline đổi từ **Source → Build → Deploy** thành **Source → Deploy**. Stage Deploy nhận `SourceArtifact` thay vì `BuildArtifact`; CodeBuild không còn được gọi.
- `appspec.yml`: copy toàn bộ source vào `/opt/smartedu/app`; bỏ artifact `image-uri.env`; `AfterInstall` timeout tăng lên 3600 giây vì build trên t3.micro.
- Bỏ hook `ApplicationStop` và xóa `scripts/deploy/00-application-stop.sh`: deployment đầu tiên fail ngay tại hook này vì chưa có bản deploy thành công trước đó để lấy script. Container cũ vẫn được giữ và chỉ bị thay trong `03-application-start.sh` sau khi build xong.
- `scripts/deploy/01-before-install.sh`: xóa source cũ, tạo swap 2 GiB nếu chưa có, đảm bảo Docker chạy.
- `scripts/deploy/02-after-install.sh`: bỏ ECR login/pull; ghi env runtime rồi `docker build -t smartedu:latest` tại `/opt/smartedu/app`.
- `scripts/deploy/03-application-start.sh`: bỏ `image-uri.env`; thay container bằng image vừa build, chờ health rồi mới chạy Admin bootstrap.
- `infra/cloudformation/smartedu.yaml`: thêm swap vào userdata, ghi `deploy.env` sớm hơn, thêm quyền đọc artifact S3 cho CodeDeploy service role, bỏ stage Build. ECR/CodeBuild vẫn còn trong template nhưng không dùng.
- `buildspec.yml`: giữ lại làm tài liệu cho phương án CodeBuild tương lai, ghi rõ pipeline hiện tại không dùng.
- Docs: cập nhật `docs/AWS_DEPLOY_GUIDE.md`, `docs/AWS_MIGRATION.md`, `docs/IMPLEMENTATION_STATUS.md` theo luồng build trên EC2.
- Kiểm tra: parse YAML template + `appspec.yml` qua; quét property CloudFormation `cfn-props-ok`; `bash -n` toàn bộ script deploy qua; `git diff --check` qua. Chưa chạy được CodeDeploy thật vì không có AWS CLI.
- Bước tiếp theo: người dùng **Update stack** bằng template mới tại `ap-southeast-2`, bấm **Release change**, theo dõi CodeDeploy; nếu Deploy đỏ, gửi event/hook lỗi để sửa tiếp.
- Lỗi thực tế gặp sau đó: deployment `d-ME4TD4OZL` fail tại `ApplicationStop` sau 0 giây, các bước sau bị skip. Đã bỏ hook `ApplicationStop` và xóa script no-op; cần push commit mới rồi Release change, không bấm Retry deployment cũ.

## A09 — Reset ApplicationStop bằng deployment group mới — 25/11/2026

- Hiện tượng: deployment `d-KQLT16IP9` (artifact mới, `appspec.yml` trên GitHub đã bỏ `ApplicationStop`) vẫn fail tại `ApplicationStop` sau 0 giây; các bước sau skip. Console không hiển thị error code.
- Nguyên nhân: CodeDeploy chạy `ApplicationStop` từ deployment trước đó. Group `smartedu-ec2` đã có con trỏ tới deployment fail trước, nên script cũ vẫn được gọi dù revision mới không còn hook.
- Xử lý: thêm resource `DeploymentGroupV2` tên `smartedu-ec2-v2`, cùng application/service role/tag filter, không có lịch sử deployment; pipeline chuyển sang dùng group này. Giữ group cũ để CloudFormation không phải xóa lịch sử.
- Kết nối EC2: port 22 chưa mở nên EC2 Instance Connect không dùng được; chuyển sang **SSM Session Manager** (instance role đã có `AmazonSSMManagedInstanceCore`).
- File đổi: `infra/cloudformation/smartedu.yaml`, `docs/AWS_DEPLOY_GUIDE.md`, PROGRESS/TODO.
- Kiểm tra: parse YAML + quét property CloudFormation qua; `git diff --check` qua.
- Bước tiếp theo: push commit, **Update stack**, **Release change**; deployment mới phải bắt đầu từ `BeforeInstall` (ApplicationStop được bỏ qua). Nếu `BeforeInstall`/`AfterInstall` lỗi, lấy log qua SSM.

## A10 — CodeDeploy agent chưa được cài — 25/11/2026

- Bằng chứng từ SSM Run Command trên instance `i-00230470dcedfe1e1`: `/var/log/aws/codedeploy-agent/codedeploy-agent.log` và `/opt/codedeploy-agent/deployment-root` đều **không tồn tại**. Agent chưa được cài, nên deployment fail ngay `ApplicationStop` sau 0 giây; không phải lỗi script/appspec.
- Nguyên nhân userdata (đã xác nhận bằng output Run Command): lệnh đầu `dnf install -y docker ruby wget unzip curl` fail vì AL2023 có sẵn `curl-minimal`, xung đột với package `curl`. Userdata dùng `set -e` nên dừng ngay, không cài Docker/CodeDeploy agent và không tạo `/opt/smartedu/deploy.env`.
- Thiếu quyền: instance role chưa có managed policy `AmazonEC2RoleforAWSCodeDeploy`, nên agent có cài cũng không poll được deployment.
- Sửa template: thêm `arn:aws:iam::aws:policy/service-role/AmazonEC2RoleforAWSCodeDeploy`; userdata bỏ `ruby` và `curl`, dùng installer `latestv2/install` (agent 2.x không cần Ruby).
- Sửa instance hiện tại: hướng dẫn chạy **AWS-RunShellScript** qua SSM để cài Docker + agent `latestv2`, tạo `/opt/smartedu/deploy.env`, bật `codedeploy-agent`. Docs đã thêm lệnh cụ thể.
- Kiểm tra: parse YAML + quét property CloudFormation qua; `git diff --check` qua.
- Kết quả thực tế: người dùng **Update stack** bằng template đã sửa → EC2 được thay bằng instance mới `i-03e2f7f1d8f50921c`, userdata chạy thành công nên Docker và CodeDeploy agent `2.x` được cài sẵn (không cần chạy Run Command cài thủ công). Pipeline **Release change** với group `smartedu-ec2-v2` → deployment thành công (Stage Deploy xanh theo báo cáo/ảnh của người dùng, 18/11/2026 lúc 18:05 theo ảnh chụp màn hình ngày 25/11/2026).

## A11 — Deploy AWS thành công — 25/11/2026

- Trạng thái: pipeline `smartedu-pipeline` (Source → Deploy) chạy xanh; CodeDeploy group `smartedu-ec2-v2` deploy thành công trên instance mới `i-03e2f7f1d8f50921c`. Các hook `BeforeInstall`/`Install`/`AfterInstall`/`ApplicationStart`/`ValidateService` đã chạy; Docker image `smartedu:latest` được build trên EC2 và container `smartedu` được thay thành công.
- Chuỗi nguyên nhân đã xác nhận và xử lý xong: CloudFront chưa xác minh → dùng HTTP; quota CodeBuild bằng 0 → bỏ stage Build; `ApplicationStop` fail do agent chưa cài → dùng group mới + userdata cài agent `latestv2`; userdata fail do xung đột `curl-minimal` → bỏ package `curl`.
- Instance mới làm thay đổi public DNS/IP: URL cũ `ec2-54-252-178-236...` không còn dùng; phải lấy `SiteUrl`/`InstancePublicDns` mới trong tab **Outputs** của stack `smartedu-demo`.
- Branch `aws-deploy` đã push đầy đủ: `git status` sạch, local và origin cùng `35d123f`; không còn commit nào chưa push.
- Kiểm tra chưa có bằng chứng từ agent (không có AWS CLI/credentials): chưa tự gọi `SiteUrl/api/health`, chưa test đăng nhập Admin, persistence sau restart/redeploy và Budgets. Đây là việc người dùng cần làm tiếp theo theo `docs/AWS_DEPLOY_GUIDE.md` mục 4.4.
- File đổi trong phiên này: `infra/cloudformation/smartedu.yaml`, `appspec.yml`, xóa `scripts/deploy/00-application-stop.sh`, `docs/AWS_DEPLOY_GUIDE.md`, `docs/AWS_MIGRATION.md`, `docs/IMPLEMENTATION_STATUS.md`, PROGRESS/TODO. Không đổi mã nguồn ứng dụng; không ghi secret vào repo.
- Kiểm tra tĩnh đã chạy ở các commit cuối: parse YAML template/appspec qua, quét property CloudFormation (`cfn-props-ok`) qua, `bash -n scripts/deploy/*.sh` qua, `git diff --check` qua. Kiểm tra ứng dụng trước khi deploy: typecheck/lint/build exit 0, `npm test` 13/13 pass.
- Bước tiếp theo: người dùng lấy URL mới từ Outputs → mở `/api/health` → đăng nhập Admin bằng tài khoản trong SSM → tạo thử lớp/sinh viên/điểm danh/mượn trả → restart container hoặc redeploy để kiểm tra persistence → kiểm tra Budgets `$1`/`$5` và chi phí public IPv4. Nếu health đỏ, lấy `sudo docker logs --tail 100 smartedu` qua SSM.

## A12 — Viết lại README theo bản deploy thực tế và giao nghiệm thu — 26/11/2026

- Yêu cầu: viết lại README trên GitHub cho khớp những gì đã làm để deploy được app, đồng thời giao 6 việc nghiệm thu còn lại cho các thành viên khác thực hiện.
- README cũ (bản GitHub) mô tả kiến trúc serverless dự kiến: QR động, nhận diện khuôn mặt, RDS PostgreSQL, Cognito, SES, Lambda/API Gateway, phạt/đặt trước/xuất báo cáo — không có trong source. Đã thay toàn bộ bằng bản mô tả đúng: React 19/Vite/Express 5/SQLite, một EC2 `t3.micro` chạy Docker, EBS cho dữ liệu, CodePipeline Source → Deploy, CodeDeploy group `smartedu-ec2-v2`, SSM cho Admin, Budgets `$1`/`$5`, HTTP tạm thay CloudFront.
- README mới gồm: bảng trạng thái, nghiệp vụ đã có, sơ đồ kiến trúc kèm luồng hook deploy, công nghệ thực tế, cấu trúc repo, chạy local, 9 bước triển khai AWS đã thực hiện, bảng lỗi thật đã gặp và cách sửa, chi phí ~$13.6/tháng, phần chưa làm, tài liệu liên quan.
- Mục "Nhiệm vụ nghiệm thu" chia thành N1–N6, gán theo vai trò TV1–TV5, mỗi việc có cách làm, điều kiện đạt và bằng chứng cần lưu; kèm nguyên tắc cấm seed/xóa stack/stop instance, mẫu bảng ghi kết quả và lệnh đọc log qua SSM `AWS-RunShellScript`.
- Đồng bộ tài liệu liên quan: `AGENTS.md` (bỏ quyết định giữ README GitHub, cập nhật phạm vi "đã deploy thử AWS"); `docs/IMPLEMENTATION_STATUS.md` (thêm mục triển khai AWS 25/11, bỏ dòng "chưa triển khai", sửa hàng IaC/monitoring, thêm hàng rollback); `LOCAL_SETUP.md` và `docs/DEMO_GUIDE.md` (bỏ câu "chưa triển khai AWS").
- Kiểm tra đã chạy: script Python kiểm tra toàn bộ link tương đối trong README/LOCAL_SETUP/IMPLEMENTATION_STATUS/DEMO_GUIDE/AGENTS — không có link thiếu trong repo (3 link `../Readme/*` của AGENTS trỏ ra ngoài repo, có từ trước); số fence code trong README chẵn; `git diff --check` qua.
- Chưa kiểm tra: render thực tế trên GitHub sau khi push và anchor của tiêu đề có emoji; nếu lệch, sửa link mục lục ở lần cập nhật sau.
- Bước tiếp theo: push commit; giao TV1–TV5 chạy N1–N6; tổng hợp kết quả vào PROGRESS/TODO và cập nhật lại bảng trạng thái nghiệm thu trong README khi có bằng chứng.

## A13 — Báo cáo Word cho đồ án — 27/11/2026

- Yêu cầu: tạo file `.docx` báo cáo môn Điện toán đám mây với tiêu đề "Hệ thống quản lý thư viện thông minh cho Học sinh / Sinh viên", dùng lại trang bìa UTH từ mẫu `Bao_cao_Nhom_7_Mangmaytinhnangcao.docx`, bảng thành viên đổi thành Nhóm 10 với đúng 5 dòng, để trống họ tên và MSSV.
- File đầu ra: `/Users/congphan/Downloads/Bao_cao_Nhom_10_He_thong_quan_ly_thu_vien_thong_minh.docx` (ngoài repo, không commit binary vào Git). Kế thừa lề trái 2,5 cm, các lề còn lại 2 cm, khổ Letter, Times New Roman, header/footer đổi sang "BÁO CÁO ĐIỆN TOÁN ĐÁM MÂY – NHÓM 10" và "Nhóm 10 – Khoa Công nghệ Thông tin | Trang ..."; giữ logo UTH có sẵn trong mẫu.
- Cấu trúc: bìa, mục lục tự động (trường TOC cập nhật khi mở Word; không dùng `w:updateFields` vì gây treo Word), danh mục hình/bảng, 6 chương, tài liệu tham khảo, 3 phụ lục. Tổng 29 trang khi render thử, 5 hình tự vẽ, 16 bảng.
- Nội dung bám source thực tế: nghiệp vụ và quy tắc backend, schema 12 bảng, API, React/Express/SQLite/Docker, CloudFormation + CodePipeline Source → Deploy + CodeDeploy `smartedu-ec2-v2` + SSM + Budgets, 13/13 test, bảng lỗi đã gặp và checklist N1–N6. Không ghi nhận kết quả AWS chưa có bằng chứng; báo cáo nêu rõ đây là bản deploy thử, chưa có seed trên AWS và đang dùng HTTP tạm.
- Script sinh báo cáo và ảnh nằm trong thư mục tạm `/private/var/folders/3j/6dz9pm756p17jq8vbz96h_bh0000gn/T/` (`build_report.py`, `report_assets_src.py`), không đưa vào repo vì chỉ phục vụ lần tạo báo cáo này.
- Kiểm tra đã chạy: mở lại bằng `python-docx` (230 paragraph, 16 bảng, 6 ảnh inline gồm logo UTH và 5 hình; bảng bìa 6 dòng, 5 dòng tên/MSSV trống); `zipfile.testzip()` qua; mở bằng Microsoft Word 16.55 và xuất PDF thành công 29 trang, xem lại bìa/mục lục/bảng/hình/phụ lục; không còn self-entry "MỤC LỤC" trong TOC.
- Điểm còn lại: tên giảng viên trên bìa để dấu chấm vì chưa có thông tin; người dùng tự điền 5 thành viên và MSSV. Nếu Word không tự cập nhật mục lục, bấm F9 vào trường TOC. Không có file PDF bàn giao, PDF chỉ dùng để kiểm tra bố cục.

## A14 — Điền thành viên và kết quả nghiệm thu N1–N6 vào báo cáo — 30/11/2026

- Yêu cầu: cập nhật báo cáo Word với họ tên/MSSV thật của 5 thành viên, phân công N1–N6 và kết quả nghiệm thu đã hoàn tất; giữ nguyên bìa UTH, tiêu đề và bố cục 6 chương.
- Đã điền bìa và Bảng C.1 theo thứ tự: Trần Phước Thành — `075205013292` (N1, N2); Nguyễn Vũ Huy — `036205011640` (N3, N6); Lương Hoàng Phúc — `077205000331` (N4, N5); Thái Phúc Gia Thịnh — `079205003490` (Cloud/DevOps); Nguyễn Hoàng Nam Anh — `033205013140` (Web/Frontend).
- Cập nhật mục 4.3, 4.6, 5.1 và Phụ lục B: N1–N6 đều **Đạt**, có người thực hiện, thời điểm `30/11/2026` và bằng chứng tóm tắt. Thêm tiểu mục **Kết quả thực nghiệm** và Bảng 4.4 (mã, nội dung, người thực hiện, kết quả, bằng chứng); danh mục bảng biểu có thêm Bảng 4.4.
- Giảng viên hướng dẫn vẫn để dấu chấm vì chưa có tên. Báo cáo ghi rõ ảnh chụp/log gốc do nhóm lưu ngoài repo; chưa có file ảnh/log N1–N6 nào được cung cấp để chèn trực tiếp.
- Kiểm tra: `python-docx` đọc lại 273 paragraph, 17 bảng, 6 ảnh inline; `zipfile.testzip()` qua; Microsoft Word 16.55 mở và xuất PDF 30 trang; đã xem bìa, mục 4.6, Bảng 4.3/4.4, Phụ lục B/C. Mục lục hiển thị 4.6 = 22, chương 5 = 24, Phụ lục B = 29, Phụ lục C = 30, khớp trang PDF thực tế; bảng bìa không còn lỗi xuống dòng “STT”. Tiểu mục Heading 3 mới không được thêm vào TOC để giữ nguyên các entry cũ.
- File bàn giao: `/Users/congphan/Downloads/Bao_cao_Nhom_10_He_thong_quan_ly_thu_vien_thong_minh.docx` (ngoài repo, không commit binary). PDF kiểm tra nằm trong thư mục tạm, không phải file bàn giao.
- Bước tiếp theo: nếu nhóm cung cấp ảnh/log gốc, chèn thêm vào mục 4.6 hoặc Phụ lục A (checklist sau khi đánh số lại ở A15); điền tên giảng viên khi có thông tin.

## A15 — Bỏ Phụ lục A và đánh số lại các phụ lục — 01/12/2026

- Yêu cầu: xóa Phụ lục A “Hướng dẫn chạy local”; chỉnh mục lục và phần còn lại theo lựa chọn của người dùng là đổi B→A, C→B.
- Đã xóa nguyên khối Phụ lục A gồm tiêu đề, 3 đoạn nội dung và đoạn ngắt trang trước phụ lục kế tiếp. Tiêu đề còn lại thành **PHỤ LỤC A. CHECKLIST NGHIỆM THU** và **PHỤ LỤC B. PHÂN CÔNG THÀNH VIÊN**; `Bảng C.1` thành `Bảng B.1` ở cả danh mục bảng và caption; mọi tham chiếu “Phụ lục B” trong mục 4.3/4.6/5.1 và ghi chú cuối báo cáo đổi thành “Phụ lục A”. Câu tổng quan bỏ cụm “lệnh chạy local”.
- Mục lục: bỏ entry “PHỤ LỤC A. HƯỚNG DẪN CHẠY LOCAL”; giữ nguyên bookmark/PAGEREF của hai heading còn lại, chỉ đổi nhãn và cache số trang thành A = 28, B = 29. Các entry trước đó không đổi vì phụ lục nằm cuối tài liệu.
- Kiểm tra: `python-docx` 267 paragraph, 17 bảng, 6 ảnh, `zipfile.testzip()` qua; không còn chuỗi “HƯỚNG DẪN CHẠY LOCAL”, “Bảng C.1”, “Phụ lục B”, “PHỤ LỤC C”. Microsoft Word 16.55 xuất PDF 29 trang (lần đầu báo AppleEvent -609, retry process mới qua); trích xuất text xác nhận mục lục trang 3, danh mục bảng trang 4, Phụ lục A trang 28, Phụ lục B trang 29. Không xem được ảnh render do môi trường không nhận image input.
- File bàn giao đã thay: `/Users/congphan/Downloads/Bao_cao_Nhom_10_He_thong_quan_ly_thu_vien_thong_minh.docx`. Bản 30 trang trước đó vẫn có tại `/private/var/folders/3j/6dz9pm756p17jq8vbz96h_bh0000gn/T/report_members_final.docx`; PDF kiểm tra tại `report_no_apxA.pdf` cùng thư mục. Không commit binary.
- Bước tiếp theo: A15 trong TODO vẫn mở — điền tên giảng viên và chèn ảnh/log N1–N6 nếu nhóm cung cấp.

## Chạy local trên macOS — 20/11/2026

- Yêu cầu: người dùng cần bản Node global và chạy demo local trên máy macOS 12 (Intel) tại `/Users/congphan/Documents/DTDM/10---DTDM` — đây là vị trí source hiện tại trên máy này; bản Windows `C:\Mon_Hoc\DienToanDamMay\web\SmartEdu` trong các checkpoint cũ không còn dùng ở đây.
- Máy ban đầu không có node/npm. `brew install node` đã bị hủy sau ~42 phút vì macOS 12 Monterey không có bottle Homebrew: 34 gói phải build từ source (llvm, rust, python@3.15…). Trước khi hủy, brew kịp nâng pkgconf 3.0.11, ca-certificates 2026-11-05, mpdecimal 4.0.1; openssl@4 vẫn 4.0.3. Không còn tiến trình brew.
- Node global được cài từ tarball chính thức `node-v24.22.1-darwin-x64.tar.xz` (đã đối chiếu SHA-256 với SHASUMS256.txt), giải nén tại `/usr/local/lib/node-v24.22.1-darwin-x64`; symlink `node`/`npm`/`npx`/`corepack` trong `/usr/local/bin`. Fresh zsh login: node v24.22.1, npm 11.19.1, `node:sqlite` dùng được. Node này không do Homebrew quản lý; `brew list node` trống.
- Đã chạy `npm install` (261 packages; cảnh báo ESLint 9 deprecated, 7 moderate vulnerabilities, esbuild install-script chưa approve nhưng binary có sẵn và Vite chạy được), sau đó `npm run setup` → migration và seed xong, database tại `.data/smartedu.sqlite`. Không reset/ghi đè dữ liệu demo.
- Lần chạy local trước dùng lệnh `nohup npm run dev > .data/dev-server.log 2>&1 < /dev/null &` với launcher PID 27290, API PID 27306 cổng 3001, Vite PID 27307 cổng 5173; lúc đó health trả `{"status":"ok","database":true}` và trang web HTTP 200. Lần trước dùng background shell tool bị timeout 10 giây và làm server tắt; giờ không dùng cách đó.
- Tại lần kiểm tra 24/11, `ps -p 27306,27307` không còn process, `lsof` không thấy listener 3001/5173 và `curl http://127.0.0.1:5173/api/health` trả ECONNREFUSED. Không coi server local đang chạy. Khởi động lại bằng lệnh nohup ở trên từ thư mục dự án, rồi kiểm tra PID/port mới; dừng bằng `kill` các PID mới. DB demo tại `.data/smartedu.sqlite` không bị thay đổi bởi tác vụ AWS này.
- Chưa chạy typecheck/lint/build/test trong lượt này vì không đổi mã nguồn. Bước tiếp theo: người dùng test demo theo docs/DEMO_GUIDE.md (N01); nếu có lỗi cụ thể thì xử lý. Phần hoãn giữ nguyên theo docs/IMPLEMENTATION_STATUS.md.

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
- Phần hoãn: quên mật khẩu/email/thông báo/mobile và các mục chi tiết trong docs/IMPLEMENTATION_STATUS.md. AWS thực tế vẫn chưa deploy; A01/A02 chỉ chuẩn bị source/IaC/pipeline. Không coi các mục hoãn là đã code.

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
| 24/11/2026 | A02 | CloudFormation báo lỗi ECR Public tại Sydney; đổi sang ECR private, cập nhật docs/script; YAML/shell/diff/typecheck/lint/build/test 13/13 qua; vẫn chưa deploy |
| 24/11/2026 | A03 | IAM báo `AWSCodeDeployRole` không attach được do thiếu `service-role/`; đã sửa ARN trong template và thêm hướng dẫn xóa stack rollback |
| 24/11/2026 | A04 | Budget báo property `Amount` sai cấp; chuyển sang `BudgetLimit.Amount/Unit`, quét toàn template theo resource spec chính thức qua |
| 25/11/2026 | A05 | CodeBuild báo image AL2023 không hỗ trợ LINUX_CONTAINER/SMALL; đổi sang `aws/codebuild/standard:7.0`, static check template qua |
| 25/11/2026 | A06 | CloudFront từ chối tài khoản chưa xác minh; thêm `EnableCloudFront` (mặc định false), chạy HTTP tạm trên EC2, cookie secure theo origin, static check qua |
| 25/11/2026 | A07 | Pipeline Build fail do quota CodeBuild tài khoản bằng 0; xác nhận local pass, ghi hướng dẫn Service Quotas/Support, chưa deploy được |
| 25/11/2026 | A08 | Chuyển pipeline sang Source → CodeDeploy, EC2 tự build Docker image; thêm swap, sửa scripts/appspec/template; static check qua, chờ deploy thật |
| 25/11/2026 | A09 | Deployment mới vẫn fail ApplicationStop do con trỏ deployment cũ; thêm group `smartedu-ec2-v2`, pipeline dùng group mới; static check qua |
| 25/11/2026 | A10 | SSM xác nhận CodeDeploy agent chưa cài; thêm IAM policy cho agent, đổi userdata sang latestv2, ghi lệnh cài thủ công; static check qua |
| 25/11/2026 | A11 | Update stack tạo instance mới, userdata cài agent thành công; Deploy xanh trên `smartedu-ec2-v2`; chờ người dùng verify health/login/persistence/budgets |
| 26/11/2026 | A12 | Viết lại README theo bản deploy thực tế, thêm nhiệm vụ nghiệm thu N1–N6 cho TV1–TV5; đồng bộ AGENTS/IMPLEMENTATION_STATUS/LOCAL_SETUP/DEMO_GUIDE; kiểm tra link và YAML/diff qua |
| 27/11/2026 | A13 | Tạo báo cáo Word 29 trang dùng lại bìa UTH, bảng Nhóm 10 với 5 thành viên để trống; 6 chương, 5 hình, 16 bảng, TOC tự động; mở lại bằng python-docx/Word và xuất PDF kiểm tra qua |
| 30/11/2026 | A14 | Điền 5 thành viên/MSSV và phân công N1–N6; ghi kết quả Đạt, thêm Bảng 4.4 và tiểu mục Kết quả thực nghiệm; báo cáo 30 trang, 17 bảng, 6 ảnh; Word/PDF/python-docx/zip qua |
| 01/12/2026 | A15 | Bỏ Phụ lục A, đổi B→A và C→B gồm TOC, heading, Bảng C.1→B.1 và mọi tham chiếu; báo cáo 29 trang, python-docx/zip/Word PDF qua |
| 01/12/2026 | A17 | Dọn GitHub: commit kết quả nghiệm thu, thêm `.DS_Store`/`*.docx`/`~$*` vào `.gitignore`, đưa `set_covers.py` ra ngoài repo, đồng bộ `main` = `aws-deploy` và xóa nhánh cũ `BE`/`FE`/`Web`; chèn liên kết repo vào cuối báo cáo (trang 29), PDF 29 trang qua; repo chuyển public kèm description/topics để link mở được |
| 01/12/2026 | A18 | Chốt hồ sơ nộp bài: đánh dấu hoàn tất các mục nhật ký A02–A12 đã xử lý ở A11/N1–N6, đóng A15 (tên GV đã có, ảnh/log giữ ngoài repo), ghi khối “Trạng thái chốt” trong TODO; xuất PDF cuối cùng cạnh file `.docx`; còn mở không chặn nộp: CloudFront HTTPS, N01–N04, B01–B08 |
| 02/12/2026 | A19 | Thay Hình 3.1 “Kiến trúc triển khai trên AWS” bằng sơ đồ mới (PNG 3200×2000, giữ nguyên chiều cao 3,72 in nên bố cục không đổi); caption và Danh mục hình giữ nguyên; báo cáo vẫn 29 trang, 17 bảng, 6 ảnh; Word xuất PDF kiểm tra trang 15 qua |


