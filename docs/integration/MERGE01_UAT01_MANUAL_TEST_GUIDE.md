# UAT-01 — Hướng dẫn nghiệm thu thủ công

> Bằng chứng lịch sử MERGE-01B. PR đã merge trong MERGE-01C. Theo quyết định Owner, DB staging/production là NOT_APPLICABLE. Dùng [UAT-01 chính thức](MERGE01C_OFFICIAL_UAT01.md) và [chính sách migration local](MERGE01C_LOCAL_DATABASE_POLICY.md) cho thao tác hiện hành.

Mở [UAT-01 đăng nhập](http://127.0.0.1:45531/login). Web và API dùng đúng bộ service UAT, với DB riêng giữ dữ liệu giữa các phiên. Dùng tài khoản A ở hồ sơ trình duyệt thường và B ở hồ sơ khác hoặc một phiên ẩn danh. Hai tab cùng hồ sơ dùng chung phiên đăng nhập. Có thể tự đăng ký hai tài khoản tổng hợp, hoặc dùng cặp đã tạo trong tệp local ngoài Git `D:/Development/LifeQuest_UAT01/accounts.local.json`. Chỉ thử dữ liệu giả. Không dùng mật khẩu hoặc tài khoản demo/production.

| Kiểm tra | Trạng thái | Thao tác và điều kiện đạt |
| --- | --- | --- |
| UAT-01 Auth và session | LIVE_VERIFIED | Đăng ký, thử sai mật khẩu, login, reload và mở lại tab, giữ đúng danh tính. Logout rồi mở /profile phải về login. |
| Auth quên/đặt lại mật khẩu | NOT_IMPLEMENTED | Chưa có luồng gửi mail/khôi phục mật khẩu được kiểm. Kiểm session restore qua login/reload ở hàng trên. |
| UAT-02 Profile | LIVE_VERIFIED | Mở Hồ sơ, đổi tên hiển thị/bio và reload. B giữ dữ liệu riêng. Tab Bạn bè hiển thị nhãn live sau khi đăng nhập. |
| UAT-03 Friends và block/unblock | LIVE_VERIFIED | A tìm B theo username, gửi hoặc hủy lời mời. B nhận rồi chấp nhận/từ chối. A block B, kiểm danh sách blocked riêng của A. B không được unblock thay A. A unblock rồi kiểm lại. |
| UAT-04 Task | LIVE_VERIFIED | Mở Công việc, tạo Task, chỉnh sửa, ghim, lưu trữ. Tạo Task thường rồi hoàn tất, reload để kiểm trạng thái. |
| UAT-05 Quest/Epic | LIVE_VERIFIED | Mở Hành trình, tạo Quest và Chặng (Epic/Milestone), thêm Task liên kết và reload. B không thấy dữ liệu của A. Giữ từ “Chặng” của baseline. |
| UAT-06 Habit | LIVE_VERIFIED | Tạo thói quen ngày, check-in một lần, thử check-in trùng ngày và reload. Backfill lịch sử có issue reward riêng. |
| UAT-07 Calendar/Today | LIVE_VERIFIED | Tạo lịch Task/Habit hôm nay. Kiểm Dashboard Today và Calendar ngày/tuần/tháng, chỉnh lịch rồi reload. |
| UAT-08 Streak/XP/Coin/Level | PARTIALLY_LIVE | Kiểm personal streak và số dư từ hoàn thành hợp lệ. Với task MEDIUM thông thường, lượt QA tương ứng thấy +20 XP/+10 Coin. Duo/social streak và Habit Duel còn preview hoặc không đủ điều kiện. |
| UAT-09 Feed văn bản | LIVE_VERIFIED | Tạo status text cho FRIENDS khi A/B đã kết bạn, B đọc và comment/reaction. Một tài khoản thứ ba hoặc B sau block/unfriend kiểm quyền truy cập lại. |
| UAT-10 Notification V1 | LIVE_VERIFIED | Friend request, Poke hoặc tương tác Post tạo notification. Mở bell và Center, mark một/all, reload, kiểm tùy chọn thông báo. Badge polling có thể mất tới một nhịp 45 giây. |
| Messenger/Group, Album/Moments, shared Quest, Habit Duel | MOCK_ONLY | Nếu UI hiện preview, chỉ thử bố cục. Không nghiệm thu gửi tin, quyền thành viên hoặc dữ liệu lưu phía server. |
| Media upload/Proof ảnh và Duo Proof | DISABLED | Không có tuyến upload chấp thuận. Required-proof guard ở Backend có sẵn, upload ảnh chưa được nghiệm thu. |
| AI Studio và FCM/APNs | NOT_IMPLEMENTED | Không có end-to-end integration cho các chức năng này trong UAT. |

Các trạng thái dựa trên regression MERGE-01 và phạm vi smoke của UAT hiện tại. UAT owner vẫn cần ký nghiệm thu thủ công. Không đợi thông báo ngoài trình duyệt vì không có FCM/APNs.

## Phiếu phản hồi Owner

| Mã ca / URL | PASS / FAIL / BLOCKED | Loại vấn đề | Tài khoản A/B, viewport, bước tái hiện, mong đợi và thực tế | Ảnh hoặc thời điểm |
| --- | --- | --- | --- | --- |
| UAT-xx | Chưa thử | Chọn một loại bên dưới | Chỉ ghi định danh tài khoản giả, không ghi mật khẩu/token | Đường dẫn ảnh |

Loại vấn đề gồm **UI visual defect**, **UX defect**, **Backend functional defect**, **API contract defect**, **Security defect**, **Missing SRS functionality** và **Optional enhancement**. Lỗi chức năng nghiêm trọng, sai contract, lộ dữ liệu hoặc thiếu SRS bắt buộc giữ chặn publication. Vấn đề bố cục nhỏ và cải tiến tùy chọn đưa vào backlog sau khi owner phân loại. [Danh mục phạm vi](LIFEQUEST_FEATURE_SCOPE_PRIORITY_MATRIX.csv) · [Backlog UI](LIFEQUEST_UI_ENHANCEMENT_BACKLOG.md)

## Smoke thực tế

Đã kiểm trên Browser với hai context độc lập. Login, nhãn Friends, tìm người dùng, gửi, chấp nhận, reload, dữ liệu giữ sau restart UAT. Đã tạo một bài text synthetic trên Backend UAT cho ảnh so sánh. Kiểm qua Nginx rằng API private từ chối guest và Media/messages/uploads chưa bật. Kết quả này không thay phiếu UAT Owner.
