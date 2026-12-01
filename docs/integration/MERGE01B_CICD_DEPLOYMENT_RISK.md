# MERGE-01B — CI/CD và tác động deployment

## Kiểm tra ngày 30/11/2026

- Diff và cây Git của candidate, develop, main không chứa `.github/workflows` hay manifest deploy ngoài GitHub được nhận diện. Candidate có script gọi Prisma trong package Backend. Script chỉ chạy khi được gọi.
- GitHub REST có xác thực trả Actions enabled nhưng 0 workflow, 0 run, 0 environment và 0 deployment ghi nhận. Check runs của develop và main đều 0. GitHub Pages endpoint trả 404. Repo webhook trả HTTP 200 với danh sách rỗng. Các branch rules và rulesets hiển thị rỗng. Admin API trả branch develop và main chưa được bảo vệ. Normal merge commit được phép. Auto-merge của repo tắt.
- **UNKNOWN** với toàn bộ cài đặt GitHub App ở repo và bên nhận event ngoài GitHub. Endpoint installation yêu cầu xác thực của chính GitHub App và không cho phép liệt kê đầy đủ bằng phiên hiện có. Repo owner hoặc Platform owner cần đối chiếu danh sách app và subscription thực tế. Các hệ thống ngoài GitHub có thể poll repo hoặc tự chạy khi head thay đổi. Không suy diễn từ số workflow hoặc webhook.
- Demo local đang healthy. Container Backend có lệnh startup gọi `npx prisma migrate deploy --config prisma7.config.ts` trước khi mở server. Restart hoặc recreate dùng image đã có, rebuild rồi start có thể dùng SQL từ image mới. Chưa có bằng chứng nối việc restart, recreate hoặc rebuild demo với Git events. QA compose lưu làm bằng chứng chỉ chạy PostgreSQL tmpfs.
- Social branch có Compose riêng ở source. Nhánh đó không nằm trong ancestry ứng viên và chưa được triển khai theo MERGE-01.

Nguồn trực tiếp gồm [Actions workflows](https://api.github.com/repos/PLGHuy3656/Life-Quest/actions/workflows), [deployments](https://api.github.com/repos/PLGHuy3656/Life-Quest/deployments), [rules develop](https://api.github.com/repos/PLGHuy3656/Life-Quest/rules/branches/develop) và [trạng thái runtime local](LIFEQUEST_CURRENT_RUNTIME_STATUS.md). Kết quả settings riêng lấy qua API read-only đã xác thực.

## Ma trận theo sự kiện

| Sự kiện | GitHub native đã quan sát | App ngoài và tác động DB tổng thể |
| --- | --- | --- |
| Push nhánh integration | Không có workflow khai báo, không có repo webhook | UNKNOWN. Chờ owner kiểm event push và target theo branch. |
| Mở PR, kể cả draft | Không có workflow khai báo, không có repo webhook | UNKNOWN. Kiểm app preview hoặc deploy nhận pull_request opened. |
| Cập nhật PR | Không có workflow khai báo, không có repo webhook | UNKNOWN. Kiểm synchronize, review/merge queue hoặc app preview. |
| Merge vào develop | Không có workflow khai báo, không có repo webhook | UNKNOWN. Kiểm đích staging nếu có và tác động startup Prisma. |
| Merge vào main | Không có workflow khai báo, không có repo webhook | UNKNOWN. Kiểm release/poller/production và startup Prisma. Ngoài phạm vi thao tác lần này. |

## Điều kiện trước publication

Repo owner xác nhận danh sách app cài đặt, nền tảng deploy ngoài GitHub và mapping event→môi trường. Nếu integration push hoặc PR có preview thì yêu cầu DB disposable, credentials riêng và chứng minh không trỏ persistent DB. Nếu event có thể deploy hoặc migrate persistent DB, tắt trigger cho lần publication hoặc có phê duyệt vận hành riêng trước event đó. Với develop chưa có branch protection hoặc CI được cấu hình, maintainer cần review thủ công QA, DB và mergeability trước normal merge. Tách riêng quyết định push, PR, merge và rollout runtime. Giữ nguyên demo.
