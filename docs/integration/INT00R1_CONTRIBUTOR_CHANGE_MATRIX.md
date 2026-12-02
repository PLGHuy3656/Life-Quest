# INT-00R1 — Ma trận thay đổi nhánh đóng góp

`git ls-remote --heads origin` xác nhận các đầu nhánh. Chỉ Mobile tiến từ `8e90808` lên `b64fa45fba2b831b3865bffd1f279a3984a4e324`; đã fetch ref Mobile để đọc hai commit. `origin/develop` là `e1df29b`, cùng tree với Integration HEAD `73f947e`. `origin/api_fe_be` là `5e21e2aca4227abe97d5e1e0d91f4d23cb8ad6c6`, thêm `d21f7b1` và `5e21e2a` trên develop. Working tree integration có các thay đổi riêng.

| Hạng mục | Phân loại | Đối chiếu và xử lý |
| --- | --- | --- |
| Friends cơ bản, tìm, chấp nhận, từ chối, block | OVERLAPPING_IMPLEMENTATION | Develop có route. Integration sửa repo/service, hook và adapter. API branch sửa DTO và UI. Giữ một client, so sánh chiều block và dữ liệu phân trang. |
| Cancel, blocked list, unblock | NEW_ON_CONTRIBUTOR_BRANCH | API branch bổ sung ba route và UI. Tích hợp từng thao tác sau kiểm tra hai tài khoản. |
| Proof theo execution | ALREADY_PRESENT | Develop và integration có metadata và kiểm tra ownership. API branch bổ sung chuyển ảnh và client. |
| Upload, tải/xóa media, media bài đăng | NEW_ON_CONTRIBUTOR_BRANCH | API branch dùng disk + Prisma và bảng SocialPostMedia. Thay lớp preview khi kiểm chứng contract và volume. |
| Quyền xem bài PUBLIC sau block | CONTRACT_MISMATCH | Nhánh API cho PUBLIC qua sớm. Kiểm tra so với quy tắc block của integration trước khi thay service. |
| Focus và quest-scoped execution list | OVERLAPPING_IMPLEMENTATION | Backend Focus có sẵn. API branch thêm target duration, client và wiring. So sánh lifecycle, đơn vị thời gian và payload với working tree. |
| Habit reward theo ngày | UNVERIFIED | Controller nhánh API chỉ bổ sung quest filter. Không có diff service eligibility trên nhánh đó. Integration có logic theo lịch và khóa nhưng ngày hợp lệ chưa được xác nhận. |
| Auth, profile, Goal priority, Milestone dates | OVERLAPPING_IMPLEMENTATION | Hai phía chỉnh client/validation/repository. Chọn contract từng phần, không thay toàn bộ httpClient. |
| Notifications/Jobs `1083a09` | OVERLAPPING_IMPLEMENTATION | Integration đã có EventBus, cron và inbox. So sánh lịch, cấu hình và dedup. |
| Friends/Social `20a9b59`, Streaks/Duos/Challenges `2f78385` | OVERLAPPING_IMPLEMENTATION | Dòng schema khác, các chức năng trùng với develop và integration. Generic challenge còn lệch Habit Duel 1v1. |
| AI `6f3b7ef` | NEW_ON_CONTRIBUTOR_BRANCH | Dịch vụ riêng, proxy, fallback và Compose. Trùng định hướng Docker. Tách phê duyệt tính năng AI. |
| Mobile `b64fa45`, demo cũ `3e73231` | NEW_ON_CONTRIBUTOR_BRANCH | `a393558` điều chỉnh Calendar và `b64fa45` thêm backdrop Fox. Bốn tệp trong `mobile-demo` thay đổi, không thấy kết nối v1 trong nguồn Mobile đã tìm. Runtime UNVERIFIED. |
| Messenger live, xác minh Social Streak, Shared Quest | MISSING | Không thấy hợp đồng sản xuất tương ứng trong router đã kiểm tra. Ngoài phạm vi đồng bộ này. |

## Bổ sung ngày 30/11 — `origin/be_api_social`

Head `06d3caa3f68cf1cbcb73775b6474100ddbd2760b`. Nhánh tiếp nối `feature/ai-and-smart-engagement` qua `7cdcc43` (backend), `6bb3d4b` (frontend) và `06d3caa` (tài liệu). Merge-base với develop, API và integration là `4975c85e7da6d32630f6e34c19ce0bcbf4585e2e`. Behind/ahead lần lượt là 27/11, 29/11 và 28/11. Có 39 đường dẫn nguồn trùng với diff tracked của working tree integration khi so hai tree với develop.

| Hạng mục | Phân loại | Kết quả rà mã |
| --- | --- | --- |
| Tin nhắn 1:1 và nhóm, Socket.IO | NEW_ON_CONTRIBUTOR_BRANCH | Đã mount `/api/v1/conversations`, có route đọc/gửi tin, đọc trạng thái, rời/xóa nhóm, và client. Kiểm tra membership, phiên/token và quyền giữa hai tài khoản trước khi dùng. Chưa xác minh server tính Social Streak theo FE-18F. |
| Friends cancel, blocked list, unblock | MISSING | Ba route hiện diện trên `api_fe_be`; `be_api_social` chỉ có contract Friends cơ bản trong `friendsRoute.js`. |
| Media/Proof | CONTRACT_MISMATCH | Nhánh Social dùng multipart tại `/api/v1/media/upload` và mount static `/uploads`. Nhánh API dùng raw image tại `/api/v1/media/uploads` với route đọc có xác thực. Volume `lifequest_uploads:/app/uploads` mới chỉ được xác nhận trong Compose. |
| Execution/XP | OVERLAPPING_IMPLEMENTATION | Guard hoàn thành trong ngày, ledger theo execution, công thức thưởng và streak lock mới. Guard theo ngày chạy ngoài transaction hoàn thành. Index integration có khóa theo quest và kiểm tra occurrence. Nhánh Social bắt buộc proof ở service hoàn thành kể cả khi không xét `proofRequirement`. Kiểm chứng policy ngày, concurrency và Task tùy chọn proof trước khi chọn logic. |
| Duo, AI Studio, Memories | NEW_ON_CONTRIBUTOR_BRANCH | Route/FE mới và AI Pipeline kế thừa. Đối chiếu Duo với Habit Duel 1v1 được duyệt; kiểm tra phạm vi trước khi nhập. |
| Prisma và Docker | CONTRACT_MISMATCH | Thêm ba migration riêng cho messaging, duo proof và streak lock. SQL 25/11 và 26/11 giống develop, vẫn mang vấn đề trùng DDL trên DB trắng. Dockerfile gọi migrate deploy khi khởi động. |

Kết quả trên là rà mã ở commit đã fetch. Chưa chạy QA hoặc runtime riêng cho nhánh Social.
