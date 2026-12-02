# Công việc SmartEdu

Cập nhật: 01/12/2026 — chốt hồ sơ nộp bài; nhật ký A02–A12 đã đánh dấu việc hoàn tất ở A11/N1–N6. Đọc [AGENTS.md](AGENTS.md) và [PROGRESS.md](PROGRESS.md) trước khi tiếp tục.

## Trạng thái chốt — 01/12/2026

Môn học đã hoàn thành và đã báo cáo; chỉ còn nộp bài. Sản phẩm nộp: `/Users/congphan/Downloads/Bao_cao_Nhom_10_He_thong_quan_ly_thu_vien_thong_minh.docx` (kèm bản PDF cùng tên) và repo public `https://github.com/Gia-Thinh/10---DTDM`.

Còn mở nhưng **không chặn nộp**:

- HTTPS/CloudFront: tài khoản chưa được AWS xác minh nên bản demo chạy HTTP; muốn bật phải mở support case rồi update stack với `EnableCloudFront=true`.
- N01–N04: kiểm thử bổ sung (upload JPG/PNG, browser E2E) và nâng ESLint khi bảo trì dependency.
- B01–B08: phần chủ động hoãn theo AGENTS (quên mật khẩu, email, mobile, RDS/Cognito/S3 thực tế, monitoring production, tính năng mở rộng).

## Chạy local trên macOS — 20/11/2026

- [x] R04 — Cài Node global 24.22.1 từ tarball chính thức (đã kiểm tra SHA-256), symlink vào /usr/local/bin; `brew install node` đã hủy vì macOS 12 build từ source. `npm install`, `npm run setup` và `npm run dev` chạy thành công; health ok, web HTTP 200. Server detached, chi tiết PID/log và cách restart trong PROGRESS.md. Không đổi mã nguồn.

## A01 — Chuẩn bị AWS trên branch `aws-deploy` — 20/11/2026

- [x] Tạo branch `aws-deploy` từ `main`; giữ các sửa tiến độ của phiên local, chưa đẩy branch lên GitHub.
- [x] Chốt phương án Free plan + credit, Docker trên EC2 t3.micro, CloudFront HTTPS, CodePipeline/CodeBuild/CodeDeploy, Budgets/SNS; không ECS/Fargate/ALB/RDS. Quyết định ban đầu ECR Public/`us-east-1` đã bị A02 thay thế.
- [x] Thêm `Dockerfile`, `.dockerignore`, `buildspec.yml`, `appspec.yml`, `scripts/deploy/*.sh`, `infra/cloudformation/smartedu.yaml`, `db/admin.ts` và `docs/AWS_DEPLOY_GUIDE.md`; cập nhật `docs/AWS_MIGRATION.md`, `docs/IMPLEMENTATION_STATUS.md`, `package.json`. Nội dung registry/region đã được A02 sửa.
- [x] Validate cục bộ lần đầu: parse YAML, typecheck, lint, 13/13 test, build đều qua; không có Docker/AWS CLI nên chưa build image hay validate/deploy stack. Đã commit trên `aws-deploy`, chưa push.

## A02 — Sửa deploy cho Free plan Sydney — 24/11/2026

- [x] Đổi `infra/cloudformation/smartedu.yaml` sang `AWS::ECR::Repository`, IAM managed policy ECR private, biến `ECR_REGION` từ `AWS::Region` và output `ImageRepositoryUri`.
- [x] Đổi `buildspec.yml` và `scripts/deploy/02-after-install.sh` sang ECR private; thêm `source /opt/smartedu/deploy.env` trong `03-application-start.sh` để hook có `AWS_REGION`.
- [x] Cập nhật `docs/AWS_DEPLOY_GUIDE.md`, `docs/AWS_MIGRATION.md`, `docs/IMPLEMENTATION_STATUS.md` cho region `ap-southeast-2` và ECR private.
- [x] Kiểm tra: YAML/shell/`git diff --check`/typecheck/lint/build qua; `npm test` 13/13. Chưa có Docker/AWS CLI nên chưa build image hay `validate-template`.
- [x] Upload template mới trong CloudFormation Console tại `ap-southeast-2` và tạo stack — đã deploy (xem A11).
- [x] Push `aws-deploy` lên GitHub — đã push; pipeline chạy từ nhánh này.
- [x] Tạo/xác nhận GitHub connection ở `ap-southeast-2` — đã có, stage Source hoạt động.
- [x] Tạo SSM `/smartedu/admin-email` (String) và `/smartedu/admin-password` (SecureString) — đã tạo; không lưu giá trị vào repo.
- [x] Chạy pipeline, xác nhận SNS email, lấy `SiteUrl`; nghiệm thu `/api/health`, login Admin, dữ liệu sau redeploy, Budgets — N1–N6 đạt 30/11/2026.
- [x] Merge `aws-deploy` vào `main` và cập nhật trạng thái deploy thực tế trong PROGRESS/docs — xong 01/12/2026.

## A03 — Sửa ARN service role CodeDeploy — 24/11/2026

- [x] Đổi ARN trong template thành `arn:aws:iam::aws:policy/service-role/AWSCodeDeployRole`.
- [x] Thêm hướng dẫn trong `docs/AWS_DEPLOY_GUIDE.md`: stack rollback phải xóa rồi tạo lại; upload template mới.
- [x] Kiểm tra YAML/grep/`git diff --check` qua; không đổi mã ứng dụng nên không chạy lại test/build.
- [x] Đã xóa stack rollback và tạo lại stack ở `ap-southeast-2` với template mới (A11).
- [x] Nghiệm thu tiếp tục ở A11 — pipeline Source → Deploy xanh.

## A04 — Sửa cấu trúc AWS Budgets — 24/11/2026

- [x] Chuyển `Amount` trong hai budget vào `BudgetLimit` kèm `Unit: USD` theo resource spec chính thức.
- [x] Quét toàn template theo CloudFormation Resource Specification: tên property/property bắt buộc/`AllowedValues` đều hợp lệ (`cfn-props-ok`); chỉ là static check, chưa validate-template AWS.
- [x] Thêm mục xử lý lỗi Budget vào `docs/AWS_DEPLOY_GUIDE.md` và ghi checkpoint PROGRESS.
- [x] Đã xóa stack rollback, upload template mới và tạo lại stack (A11).
- [x] Nghiệm thu tiếp tục ở A11.

## A05 — Đổi CodeBuild image — 25/11/2026

- [x] Đổi `Image` của CodeBuild project từ `amazonlinux2023-x86_64-standard:5.0` sang `aws/codebuild/standard:7.0` (Ubuntu 22.04, Node 24).
- [x] Cập nhật ghi chú Node 24 trong `buildspec.yml` và mục xử lý lỗi image trong `docs/AWS_DEPLOY_GUIDE.md`.
- [x] Kiểm tra YAML/resource-spec property (`cfn-props-ok`), grep image mới, `git diff --check` qua; chưa deploy thật.
- [x] Đã xóa stack rollback, upload template mới và tạo lại stack (A11).
- [x] Không thực hiện: CodeBuild bị bỏ khỏi pipeline ở A08, EC2 tự build Docker image.

## A06 — CloudFront verification và chế độ HTTP tạm — 25/11/2026

- [x] Thêm parameter `EnableCloudFront` (mặc định `false`) và condition để bỏ qua `AWS::CloudFront::Distribution` khi tài khoản chưa được xác minh.
- [x] `AppOriginParameter`/output `SiteUrl` tự chọn HTTPS CloudFront hoặc HTTP EC2 public DNS; script deploy đặt `COOKIE_SECURE` theo origin.
- [x] Cập nhật `docs/AWS_DEPLOY_GUIDE.md`: phân biệt lỗi xác minh CloudFront với xác nhận SNS, thêm `EnableCloudFront` vào lệnh deploy.
- [x] Kiểm tra YAML/resource-spec property (`cfn-props-ok`), `bash -n` script deploy, `git diff --check` qua.
- [x] Đã tạo lại stack với `EnableCloudFront=false` và push `aws-deploy`.
- [ ] Mở AWS Support case xin xác minh CloudFront (kèm nguyên văn lỗi và Request ID); sau khi được xác minh, update stack với `EnableCloudFront=true` để bật HTTPS.
- [x] Đã kiểm tra `SiteUrl/api/health`, đăng nhập Admin, persistence và Budgets — N1–N6 đạt 30/11/2026.

## A07 — CodeBuild quota tài khoản bằng 0 — 25/11/2026

- [x] Xác định Build fail do `AccountLimitExceededException: Cannot have more than 0 builds in queue`, không phải lỗi template/mã nguồn.
- [x] Chạy lại local: typecheck, lint, 13/13 test, build, `npm ci --dry-run` đều qua.
- [x] Ghi mục xử lý quota trong `docs/AWS_DEPLOY_GUIDE.md` và checkpoint PROGRESS.
- [x] Không thực hiện: quota CodeBuild không còn cần vì pipeline đã bỏ stage Build (A08).
- [x] Không thực hiện: Deploy chạy trực tiếp qua CodeDeploy trên EC2 (A08).
- [x] Nếu AWS không bật CodeBuild: chuyển pipeline sang build Docker trực tiếp trên EC2 qua CodeDeploy (không dùng CodeBuild) — đã làm ở A08.

## A08 — Build Docker trên EC2 qua CodeDeploy — 25/11/2026

- [x] Bỏ stage Build khỏi pipeline; Deploy nhận trực tiếp `SourceArtifact`.
- [x] `appspec.yml` copy source vào `/opt/smartedu/app`, tăng timeout build lên 3600 giây.
- [x] Bỏ hook `ApplicationStop` (nguyên nhân deployment đầu tiên fail sau 0 giây); container cũ được thay trong `ApplicationStart`.
- [x] Script deploy bỏ ECR login/pull, build `smartedu:latest` trên EC2, thay container sau khi build xong, chờ health trước khi tạo Admin.
- [x] Thêm swap 2 GiB trong userdata và hook `BeforeInstall`; thêm quyền S3 artifact cho CodeDeploy service role.
- [x] Cập nhật `docs/AWS_DEPLOY_GUIDE.md`, `docs/AWS_MIGRATION.md`, `docs/IMPLEMENTATION_STATUS.md`.
- [x] Kiểm tra YAML template/appspec, `cfn-props-ok`, `bash -n` script deploy, `git diff --check` qua.
- [x] Người dùng **Update stack** bằng template mới tại `ap-southeast-2`, push commit mới và bấm **Release change** (không Retry deployment cũ). Xem A11.
- [x] Theo dõi CodeDeploy: instance healthy, build image trên EC2 thành công, container `smartedu` chạy (health chi tiết chuyển sang A11).
- [x] Đã kiểm tra đăng nhập Admin, persistence sau deploy/restart và Budgets — N1–N6 đạt 30/11/2026.

## A09 — Reset ApplicationStop bằng deployment group mới — 25/11/2026

- [x] Xác nhận artifact mới trên GitHub không còn hook `ApplicationStop` nhưng deployment vẫn fail tại hook cũ.
- [x] Thêm `DeploymentGroupV2` (`smartedu-ec2-v2`) không có lịch sử; pipeline dùng group mới, giữ group cũ.
- [x] Ghi chú dùng **SSM Session Manager** để vào EC2 vì port 22 chưa mở.
- [x] Cập nhật docs/PROGRESS, kiểm tra YAML/resource-spec và `git diff --check`.
- [x] Push commit, **Update stack**, bấm **Release change**. Xem A11.
- [x] Xác nhận deployment mới không còn fail `ApplicationStop`; group `smartedu-ec2-v2` deploy thành công.
- [x] Lỗi tiếp theo (`curl-minimal`, agent chưa cài) đã xử lý ở A10; không cần lấy log bổ sung.

## A10 — CodeDeploy agent chưa được cài — 25/11/2026

- [x] Xác nhận qua SSM Run Command: không có `/opt/codedeploy-agent` và log agent trên EC2.
- [x] Thêm managed policy `AmazonEC2RoleforAWSCodeDeploy` cho instance role.
- [x] Đổi userdata sang installer `latestv2` (agent 2.x, không cần Ruby), bỏ gói `ruby` và `curl` (AL2023 có `curl-minimal` gây xung đột).
- [x] Ghi lệnh cài agent thủ công bằng `AWS-RunShellScript` trong `docs/AWS_DEPLOY_GUIDE.md`.
- [x] Người dùng **Update stack** để cập nhật IAM policy; EC2 được thay mới và userdata đã cài Docker + CodeDeploy agent `2.x`, không cần Run Command.
- [x] **Release change** trên group `smartedu-ec2-v2`: deployment thành công, build Docker trên EC2, container chạy.

## A11 — Deploy AWS thành công, chờ nghiệm thu — 25/11/2026

- [x] Pipeline Source → Deploy xanh; CodeDeploy `smartedu-ec2-v2` deploy thành công trên instance `i-03e2f7f1d8f50921c`.
- [x] Branch `aws-deploy` đã push; local và origin cùng commit `35d123f`, working tree sạch.
- [x] Sáu việc nghiệm thu đã được chuyển thành N1–N6 trong README mục "Nhiệm vụ nghiệm thu" và giao cho TV1–TV5; kết quả đều đạt ghi ở A12/A14.

## A12 — Viết lại README và giao nghiệm thu — 26/11/2026

- [x] Thay README serverless cũ bằng bản mô tả đúng bản deploy AWS single-instance (EC2 + Docker + SQLite).
- [x] Thêm bảng trạng thái, kiến trúc, luồng hook CodeDeploy, công nghệ thực tế, chi phí, phần chưa làm.
- [x] Thêm mục "Nhiệm vụ nghiệm thu" N1–N6 kèm người phụ trách, cách làm, điều kiện đạt, bằng chứng, mẫu bảng kết quả và lệnh đọc log qua SSM.
- [x] Đồng bộ AGENTS, IMPLEMENTATION_STATUS, LOCAL_SETUP, DEMO_GUIDE với trạng thái đã deploy.
- [x] Kiểm tra link tương đối, fence code, `git diff --check` qua.
- [x] Push commit README + tài liệu lên `aws-deploy` — đã push.
- [x] Chuyển nhiệm vụ N1–N6 cho TV1–TV5; nhận kết quả và ghi bảng tổng hợp. Ảnh/log gốc do nhóm lưu ngoài repo, báo cáo chỉ tóm tắt bằng chứng.
- [x] N1–N6 đạt: cập nhật PROGRESS/TODO và bảng trạng thái trong README thành "đã nghiệm thu"; đồng bộ docs/IMPLEMENTATION_STATUS.md.
- [x] Không phát sinh việc không đạt; không mở mục lỗi mới.

## Đồng bộ GitHub

- [x] G02 — Xử lý merge main: giữ nguyên README GitHub, giữ code local và hướng dẫn mới nhất trong LOCAL_SETUP.md; kiểm tra blob, xung đột, mã nguồn và ignore rules đạt. Merge commit `2fa4262`; đã xác nhận trên GitHub ở G03.
- [x] G03 — Xác nhận main đã liên kết origin/main; `git ls-remote` chứng minh GitHub và local cùng commit `2fa4262`. Các lần sau dùng Commit rồi Push/Sync Changes; không cần Publish Branch cho main.
- [x] G01 — Đã gộp lịch sử GitHub vào nhánh Web, giữ README của GitHub, dùng .gitignore local, lưu hướng dẫn local tại LOCAL_SETUP.md và push merge commit 48ca33c. Đã kiểm tra blob hai file, mã nguồn và ignore rules; git ls-remote xác nhận Web đã cập nhật, main/BE/FE giữ nguyên. Xem bằng chứng trong PROGRESS.md.

`[x]` nghĩa là đã hoàn thành và có kết quả thực tế; `[ ]` nghĩa là chưa hoàn thành. Công việc đang dở và phần đã làm của nó phải ghi trong PROGRESS. Chỉ đánh dấu xong sau khi kiểm tra tương ứng; không coi việc tạo file khung hoặc nút giao diện là hoàn thành nghiệp vụ.

## Tài liệu chuẩn bị

- [x] D01 — Đọc hai tài liệu yêu cầu và xem đủ 13 ảnh tham khảo.
- [x] D02 — Chốt chạy local, tạo mới, bám ảnh desktop, chuẩn bị hướng AWS và hoãn luồng phụ; lưu prompt chính thức.
- [x] D03 — Tạo AGENTS, PROGRESS và TODO tại thư mục SmartEdu.

## Các bước triển khai bản demo local — đã hoàn thành

- [x] T01 — Kiểm tra môi trường và chọn stack. Kiểm tra phiên bản Node/npm và các công cụ database đang dùng được; chọn frontend/backend/database theo yêu cầu local và hướng AWS. Ghi quyết định, lý do và đánh đổi vào PROGRESS, xác định cấu trúc thư mục thực tế. Không hỏi lại những lựa chọn người dùng đã chốt.
- [x] T02 — Khởi tạo dự án mới. Tạo frontend, backend, API health check, cấu hình môi trường, scripts cài/build/start, lockfile và `.gitignore` cho secrets/database/uploads/artifacts phù hợp. Chạy được hai tiến trình local; ghi port và lệnh chính xác. Không ghi đè ba file theo dõi này khi scaffold.
- [x] T03 — Tạo database, migrations và seed tái chạy được. Bao gồm users/profiles, classes, enrollments, sessions, attendance, books, book_copies, loans, renewal_requests và cấu trúc session/audit cần thiết. Tạo ràng buộc, dữ liệu đủ tình huống và tài khoản demo; xác nhận chạy lại seed không xóa/ghi đè dữ liệu người dùng.
- [x] T04 — Hoàn thiện xác thực và phân quyền. Đăng ký Sinh viên, đăng nhập hai vai trò, đăng xuất, phiên hết hạn, bảo vệ route/API và chống truy cập chéo tài khoản. Hash mật khẩu, không cho tự cấp quyền Admin, không chặn vì chưa xác minh email. Xác nhận đăng nhập hoạt động trước khi nối các module còn lại.
- [x] T05 — Tạo giao diện chung desktop. Đối chiếu 13 ảnh, tạo layout/sidebar/topbar/form/table/modal/badge và trang đăng nhập/đăng ký. Giữ đúng màu, kích thước và thứ tự menu; có trạng thái tải/rỗng/lỗi. Không triển khai mobile hoặc tương tác giả cho phần hoãn.
- [x] T06 — Người dùng và lớp. Admin tìm/xem/thêm/sửa người dùng, tạo/sửa lớp, thêm/gỡ phân lớp và chống trùng; sĩ số tính thật, bảo toàn lịch sử. Sinh viên chỉ thấy lớp được phân. Giao diện tạo/phân lớp nằm trong mục Người dùng.
- [x] T07 — Điểm danh đầu cuối. Tạo/chọn buổi, mở/đóng, danh sách Admin, lớp/buổi của Sinh viên, nút điểm danh, sửa trạng thái có dấu vết, thống kê và đồng bộ dữ liệu. Kiểm tra request lặp/đồng thời, buổi đóng và truy cập buổi không thuộc lớp.
- [x] T08 — Thư viện và bản sách. Admin tạo/sửa/xem sách theo hàng ngang, quản lý bản sách và tồn kho; Sinh viên khám phá theo lưới, tìm/lọc/phân trang/xem chi tiết. Có tài nguyên bìa local và fallback; không thêm mượn/đặt trước online.
- [x] T09 — Mượn/trả. Admin lập phiếu tại quầy và nhận trả; cập nhật tồn kho, Sách của tôi và lịch sử. Kiểm tra transaction, chống mượn trùng một bản, ba nhóm trạng thái không chồng lấn và số đếm nhất quán.
- [x] T10 — Gia hạn. Sinh viên gửi yêu cầu cho lượt mượn của mình; Admin duyệt/từ chối và cập nhật hạn trả. Chặn yêu cầu chờ bị trùng; trạng thái hai vai trò đồng bộ sau thay đổi.
- [x] T11 — Hồ sơ cá nhân. Avatar và sidebar mở cùng trang; trang cài đặt riêng lưu thông tin/avatar local có kiểm tra file. Các mã chỉ đọc đúng quyền; dữ liệu giữ sau refresh và cập nhật topbar.
- [x] T12 — Dashboard và thống kê. Tính số sách/bản sách/người dùng/lượt mượn/quá hạn, biểu đồ, buổi đang mở và hoạt động gần đây từ database; cập nhật khi nghiệp vụ thay đổi. Không hardcode số liệu trong ảnh.
- [x] T13 — Nghiệm thu và sửa lỗi. Chạy các scripts build/lint/typecheck hiện có và test tập trung vào phân quyền, điểm danh, tồn kho, gia hạn. Kiểm tra kịch bản 1–11 trong bản bàn giao, desktop của kịch bản 12, đủ 13 màn hình, refresh/khởi động lại và setup/migrations/seed theo README. Ghi bằng chứng, giới hạn và lỗi chưa xử lý.
- [x] T14 — Hoàn thiện bàn giao. Viết README, `docs/DEMO_GUIDE.md`, `docs/AWS_MIGRATION.md`, `docs/IMPLEMENTATION_STATUS.md`, schema và `.env.example`. Liệt kê đầy đủ phần làm một phần/hoãn/chưa kiểm thử, vị trí liên quan và cách bổ sung. Cập nhật PROGRESS/TODO theo kết quả thực tế.

Thứ tự trên có thể điều chỉnh theo phụ thuộc thực tế, ví dụ bổ sung seed theo module. Ghi thay đổi và bước tiếp theo vào PROGRESS; không tự bỏ nghiệp vụ quan trọng. Sau mỗi mốc, giữ ứng dụng có thể chạy và kiểm tra phần vừa làm.

## Danh sách hoãn — chưa thực hiện trong bản demo

Các mục này là danh sách để tham khảo khi mở rộng, không phải công việc cần tự động làm sau T14. Chỉ đưa vào kế hoạch triển khai khi người dùng yêu cầu mở rộng phạm vi.

- [ ] B01 — Quên/đặt lại mật khẩu.
- [ ] B02 — Xác minh email, gửi email và hộp thư kiểm thử.
- [ ] B03 — Thông báo và chức năng chuông.
- [ ] B04 — Giao diện mobile/tablet.
- [ ] B05 — Triển khai AWS thực tế, database cloud và migrate dữ liệu. Đã chuẩn bị IaC/pipeline ở A01 nhưng chưa bật tài nguyên; RDS/migrate dữ liệu vẫn chưa làm.
- [ ] B06 — Tích hợp Cognito và S3 thực tế.
- [ ] B07 — IaC, CI/CD và giám sát production. A01 đã có template/pipeline mức demo; monitoring production, rollback và báo cáo chi phí thực tế vẫn chưa có.
- [ ] B08 — Đặt trước sách, tiền phạt, AI, xuất báo cáo, đăng nhập mạng xã hội; cần chốt nghiệp vụ trước.

## Quy tắc cập nhật

- Khi bắt đầu task, ghi mã task, mục tiêu gần nhất và bước đầu tiên vào PROGRESS.
- Khi kết thúc task, ghi phần đã làm, file thay đổi, cách chạy/kiểm tra, kết quả và lỗi còn lại; chỉ tích ô khi đúng điều kiện hoàn thành.
- Task mới phát sinh phải có mã và vị trí ưu tiên rõ; không thay đổi âm thầm phạm vi đã chốt.
- Trước khi kết thúc phiên, ghi chính xác bước có thể thực hiện ngay khi quay lại; đồng bộ trạng thái cả ba file nếu có thay đổi quy tắc/kiến trúc.



## Tiếp tục sau bàn giao

- [x] R01 — Kiểm tra lỗi không hiển thị dữ liệu ngày 19/11: tại lúc kiểm tra cả 5173/3001 đều không chạy; database còn dữ liệu, integrity ok. Khởi động lại hai dịch vụ và xác nhận dashboard hiển thị 8 đầu sách/79 bản/12 Sinh viên/9 lượt mượn đang hoạt động.
- [x] R02 — Thêm START_SMARTEDU.cmd và hướng dẫn giữ terminal mở, phân biệt frontend/API, kiểm tra health; không reset database.
- [x] R03 — Chạy lại 7/7 kiểm thử API, đăng nhập Admin và xác nhận dữ liệu trong browser; đối chiếu ảnh lỗi mới và hướng dẫn tài khoản seed đúng. Giữ server hiện tại để người dùng test.

- [ ] N01 — Người dùng chạy kịch bản docs/DEMO_GUIDE.md, ghi lại lỗi hoặc thay đổi mong muốn; agent sửa theo thông tin thực tế khi được yêu cầu.
- [ ] N02 — Kiểm tra bổ sung thao tác upload JPG/PNG hợp lệ qua trình duyệt và các tổ hợp form chưa nằm trong smoke test hiện tại; đây là phần kiểm thử bổ sung, code upload đã có.
- [ ] N03 — Nâng đồng bộ ESLint/toolchain lên dòng được hỗ trợ khi bảo trì dependencies; lint hiện tại đã qua nhưng npm có cảnh báo ESLint 9 hết hỗ trợ.
- [ ] N04 — Nếu cần mở rộng QA, thêm browser E2E/visual regression và kiểm thử tải; chưa có yêu cầu kiểm thử production.

N01–N04 ghi nhận việc tiếp tục và giới hạn sau bàn giao, không thay đổi phạm vi tính năng demo đã chốt. B01–B08 vẫn chủ động hoãn.

## Bổ sung xóa trong cửa sổ chỉnh sửa — 19/11/2026

- [x] D04 — Backend/migration xóa người dùng và đầu sách khỏi danh sách, giữ lịch sử; chặn sách đang mượn, phân quyền Admin và hủy phiên người dùng bị xóa.
- [x] D05 — Nút Xóa trong form chỉnh sửa người dùng/sách, xác nhận riêng, thông báo lỗi và đồng bộ danh sách/thống kê.
- [x] D06 — Kiểm thử quyền/guard/lịch sử/persistence: 13/13 API test qua trên DB riêng; build/typecheck/lint qua; kiểm tra UI nút/xác nhận/Hủy, giữ nguyên dữ liệu demo và cập nhật tài liệu.

## Báo cáo Word — 27/11–01/12/2026

- [x] A13 — Tạo `/Users/congphan/Downloads/Bao_cao_Nhom_10_He_thong_quan_ly_thu_vien_thong_minh.docx` từ mẫu UTH: bìa Nhóm 10 với 5 dòng họ tên/MSSV trống, header/footer đổi sang Nhóm 10, 6 chương + tài liệu tham khảo + 3 phụ lục, 5 hình và 16 bảng. Đã kiểm tra bằng python-docx, zip test và xuất PDF qua Word (29 trang).
- [x] A14 — Điền 5 thành viên/MSSV vào bìa và Bảng C.1 theo thứ tự Thành, Huy, Phúc, Thịnh, Nam Anh; ghi phân công N1–N6. Cập nhật 4.3/4.6/5.1/Phụ lục B, thêm Bảng 4.4 và danh mục bảng; cache số trang TOC (4.6 = 22, chương 5 = 24, Phụ lục B = 29, Phụ lục C = 30, khớp PDF). Bản cuối 30 trang, 17 bảng, 6 ảnh; python-docx/zip/Word PDF qua, đã xem bìa, 4.6, Bảng 4.3/4.4, Phụ lục B/C. Tiểu mục mới không thêm vào TOC để giữ entry cũ. File nằm ngoài repo, không commit binary.
- [x] A15 — Bìa đã có tên giảng viên (Thầy Hàn Trung Định). Ảnh/log gốc N1–N6 do nhóm lưu ngoài repo theo quyết định 30/11/2026; không chèn vào báo cáo nên không còn việc mở.
- [x] A16 — Bỏ Phụ lục A “Hướng dẫn chạy local”; đổi B→A, C→B ở heading, TOC, `Bảng C.1`→`Bảng B.1` (danh mục bảng + caption) và mọi tham chiếu “Phụ lục B”→“Phụ lục A”; bỏ cụm “lệnh chạy local” ở câu tổng quan. Cache TOC A=28, B=29. Báo cáo 29 trang, 17 bảng, 6 ảnh; python-docx/zip/Word PDF qua, không còn chuỗi cũ. File bàn giao ngoài repo, không commit binary.
- [x] A17 — Dọn repo GitHub: commit kết quả nghiệm thu N1–N6 còn treo, `.gitignore` thêm `.DS_Store`/`*.docx`/`~$*`, chuyển helper `set_covers.py` ra `/private/var/folders/.../T/smartedu-local-helpers/`, merge `aws-deploy` vào `main` (bcfddcb) để trang mặc định hiển thị đúng bản deploy, xóa 3 nhánh cũ đã merge `BE`/`FE`/`Web`. Chèn khối “LIÊN KẾT MÃ NGUỒN” + hyperlink `https://github.com/Gia-Thinh/10---DTDM` cuối báo cáo (trang 29); Word xuất PDF kiểm tra 29 trang, 17 bảng, liên kết đúng đích. Repo chuyển sang **public**, thêm description và topics để link trong báo cáo mở được với người ngoài.
- [x] A19 — Thay Hình 3.1 “Kiến trúc triển khai trên AWS” bằng sơ đồ triển khai mới (PNG 3200×2000 + SVG nguồn ở `/Users/congphan/Downloads/smartedu-aws-deployment.*`), giữ nguyên chiều cao 3,72 in nên bố cục không đổi; caption và Danh mục hình giữ nguyên; báo cáo vẫn 29 trang, 17 bảng, 6 ảnh, Word xuất PDF kiểm tra trang 15 qua.
