# INT-01F — Manual UAT Guide (On Isolated `lifequest-anti-qa`)

**QA URL:** `http://127.0.0.1:45631` (Start via `docker compose -f docker-compose.anti-qa.yml up -d --build` inside `D:\Development\LifeQuest_Worktrees\Anti_Social`)

1. **Friends Lifecycle (3 tài khoản synthetic Alice, Bob, Charlie):**
   - Alice tìm Bob -> gửi lời mời -> hủy lời mời (`Hủy lời mời`) -> gửi lại -> Bob chấp nhận.
   - Alice chặn Bob -> mở danh sách Chặn -> thấy Bob -> bấm Bỏ chặn -> xác nhận không tự khôi phục trạng thái bạn bè.
2. **Live Friend Profile (`/profile/:uuid`):**
   - Từ danh sách Bạn bè hoặc bấm vào tên tác giả trên Bảng tin -> mở `/profile/<BobId>` -> xác nhận hiện Avatar riêng tư, tên, `@username`, bio, level, số bạn bè và bài viết được phép xem; không lộ Task/Habit/Proof/Lịch riêng tư.
   - Tài khoản bị chặn mở `/profile/<AliceId>` -> hiện lỗi từ chối truy cập.
3. **Social Text / Image / Mixed Posts & Persistence:**
   - Đăng bài chỉ có văn bản, chỉ có ảnh, và cả văn bản + ảnh (tối đa 4 ảnh) -> bấm `F5` -> ảnh tải lại ổn định qua `LOCAL_PRIVATE_V1` và phóng to được trong lightbox.
   - Thử upload lại chính ảnh vừa dùng làm minh chứng Task vào bài viết Social -> tải thành công (không bị chặn bởi `ProofConsumption`).
4. **Save / Unsave & Authorized Share:**
   - Bấm **Lưu** -> chuyển sang tab **Đã lưu** -> thấy bài viết; bấm lại để bỏ lưu.
   - Bấm **Chia sẻ** -> bài chia sẻ hiển thị thẻ bài gốc; nếu hủy kết bạn/chặn hoặc bài gốc đổi sang `Chỉ mình tôi`, người không có quyền chỉ thấy thông báo `"Bài viết gốc không còn khả dụng hoặc đã thay đổi quyền riêng tư."`.
