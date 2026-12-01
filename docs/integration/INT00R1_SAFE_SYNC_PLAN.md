# INT-00R1 — Kế hoạch đồng bộ an toàn

## Trình tự đề xuất

1. Giữ bản sao INT-00R1 và duyệt những gì còn staged. Index đã sạch marker. Tách 10 file build sinh tự động, thay đổi ảnh, lockfile và các tệp ngoài phạm vi khi nhóm phê duyệt tập thay đổi.
2. Chốt lineage với người phụ trách DB. PostgreSQL local đã áp dụng chuỗi qua delta 26/11, và chuỗi đề xuất chạy 16/16 trên database trắng. Thu metadata và catalog các môi trường khác rồi chạy kiểm tra nâng cấp trên bản clone dùng một lần trước khi chuẩn hóa bất kỳ migration đã committed nào.
3. Đối chiếu Auth, executions, Friends và Social theo từng hunk. Giữ transaction chống cấp trùng, cơ chế xác thực và quy tắc block của integration trong các điểm chồng lấn. Ưu tiên ba thao tác Friends, sau đó Proof/Media và Focus. Duyệt cấu hình lưu file và provenance trước khi dùng artifact từ nhánh API.
4. Kiểm thử ứng viên đầy đủ với DB và storage có vòng đời riêng. Chạy quyền của hai tài khoản đối với Friends, Proof và Social Media. Xác nhận Task bắt buộc bằng chứng, Habit và Quest regression, rule thưởng và mốc ngày, notification, rồi mới đề xuất đưa vào nhánh tích hợp.
5. Để AI, Mobile và các API Messenger/Shared Quest/Social Streak sang checkpoint riêng theo phạm vi đã duyệt.

Thay lịch sử migration đã committed, thay đồ thị Git bằng merge/rebase/cherry-pick, tích hợp thêm API hoặc ghi vào DB dùng chung cần phê duyệt riêng. Checkpoint này đã đổi đúng hai entry index và cập nhật ref theo dõi Mobile để đọc diff.

## QA mới

Windows PowerShell, Node `v24.21.0`, npm `11.19.0`. Kiểm tra frontend và backend lint dùng **working tree integration**. Hai file sửa index trùng nội dung working tree; các thay đổi còn lại trong index khác working tree. Bài kiểm tra SQL dùng file working tree và ba SQL đọc từ nhánh đóng góp.

| Lệnh hoặc nhóm kiểm tra | Kết quả |
| --- | --- |
| `npm.cmd run typecheck` tại `front-end` | Đạt, exit 0. |
| `npm.cmd run lint` tại `front-end` | Đạt, exit 0. |
| `npm.cmd test -- --silent` tại `front-end` | Đạt 166/166 test, 36/36 tệp, exit 0. |
| `node node_modules/vite/bin/vite.js build --outDir <thư mục tạm>` | Đạt, exit 0, có cảnh báo chunk lớn. Dùng asset đã đồng bộ, không chạy bước sync asset. |
| `npm.cmd run lint` tại `backend` | Đạt, exit 0. |
| `git diff --check` và `git diff --cached --check` | Đạt, exit 0 sau sửa. |
| PostgreSQL 18 disposable, mỗi SQL chạy với `psql -X -v ON_ERROR_STOP=1 -q --single-transaction` | 13/13 SQL integration đạt. 16/16 đạt khi nối ba SQL từ nhánh API. |
| Backend integration, browser live, mobile build | Chưa chạy. Không có ứng viên HTTP đã kết hợp và phê duyệt. Các suite HTTP hiện có tạo bản ghi, nên không chạy trên DB đang dùng. |

## SRS_UNVERIFIED

Đã tìm lại trong các workspace, đường dẫn trên refs liên quan và thử mở dự án ChatGPT được cung cấp. Kết quả tìm thấy báo cáo INT-00R, tài liệu FE-18F và manifest FE-19E, chưa có bản SRS phê duyệt. Chưa thể chứng nhận chính sách ngày thưởng Habit, quyền PUBLIC sau block, quy tắc lưu giữ bằng chứng và phạm vi các API sản xuất. Báo cáo đối chiếu các yêu cầu trong brief và tài liệu baseline đã có.

## Bổ sung ngày 30/11 — thứ tự xử lý `be_api_social`

Giữ `api_fe_be` làm nguồn đối chiếu ba thao tác Friends và quyền đọc Proof. Tách review Messenger/Socket.IO của `be_api_social` khỏi quyết định chọn media, execution và reward. Nhánh Social phục vụ thư mục upload qua Express static tại `backend/src/app.js:14`; giữ media riêng tư sau kiểm tra quyền đọc theo tài khoản trước khi chọn phần triển khai này.

Ba migration mới chưa có trong lần thử 16/16 trước đây. Giữ lineage ứng viên INT-00R1 và đối chiếu SQL mới với ba migration API trước khi thử chuỗi kết hợp ở DB trắng và bản clone nâng cấp. Dockerfile Social tự gọi `prisma migrate deploy` khi khởi động, vì vậy bước QA Compose phải dùng cấu hình DB và volume cô lập. Không đổi source hoặc index, chưa chạy Compose hoặc migration cho nhánh mới.
