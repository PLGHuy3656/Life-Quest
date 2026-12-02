# Ma trận màn hình

| Màn hình | Phân loại | Bằng chứng và khoảng trống |
| --- | --- | --- |
| Splash, Welcome | PARTIALLY LIVE | Có trang loading/welcome và tài sản splash Android. Chromium vào Dashboard theo mặc định; splash Android chưa chạy. |
| Login, Register, Logout | MOCK ONLY | Form và chuyển màn hình cục bộ. Không tạo hoặc lưu phiên thật. |
| Dashboard, Today | MOCK ONLY | Fox Room, chỉ số và quick composer. Today chưa có route độc lập lấy dữ liệu ngày. |
| Task, Habit, Quest, Chặng | MOCK ONLY | Work có tab và state cục bộ. Chi tiết mẫu, lịch sử và thưởng thật chưa nối. Sheet và quick composer hiện ghi đúng loại vào store mô phỏng. |
| Calendar | MOCK ONLY | Lịch cố định tháng 11/2026, có mẫu badge và sheet theo ngày. |
| Challenge, Group Quest | WAITING FOR CURRENT BACKEND | Chưa có workflow Mobile riêng. Lịch mẫu có mục nhóm. Xem [hợp đồng chờ](INT01M_PENDING_BACKEND_CONTRACTS.md). |
| Private Social, Saved Posts | MISSING | Có `SocialScreen.tsx` demo chưa được gắn route. Fox Snap có feed mô phỏng. |
| Messenger, Chat | MOCK ONLY | Tab, cuộc trò chuyện và tin nhắn cục bộ; thiếu REST, phân quyền và realtime. |
| Friend Profile | MISSING | Chưa có màn hình hồ sơ bạn bè. |
| Personal Profile, Settings | MOCK ONLY | Có bố cục, thao tác cục bộ và dữ liệu hồ sơ mẫu. |
| Album, Moments, Memories | MISSING | Fox Snap là thiết kế tham chiếu cho ảnh dọc, chưa phải thư viện và album. |
| Shop | MOCK ONLY | Tab Cửa hàng nằm trong Wardrobe, có catalog và Coin cục bộ. |
| Wallet, Checkout, Heart Recovery | MISSING | Chưa có các luồng tương ứng của MERGE-04A. |
| Wardrobe | MOCK ONLY | Có bố cục phụ kiện, 3D và thử đồ; quyền sở hữu/mua/trang bị cục bộ. |
| Achievements | MISSING | Profile có thành tích mẫu, chưa có danh mục hoặc trạng thái riêng. |
| Notifications | MISSING | Chưa có inbox, đếm chưa đọc, đọc tất cả hoặc deep link. |
| Mascot | PARTIALLY LIVE | Có ảnh, hoạt ảnh, tương tác và 3D cục bộ; runtime chính thức đang chờ. |
| AI Studio | WAITING FOR CURRENT BACKEND | Chưa có UI Mobile, chờ phạm vi tích hợp sau của Antigravity. |
| Focus | PARTIALLY LIVE | Có giao diện hẹn giờ cục bộ; chưa nối focus session. |
| Fox Snap camera | PARTIALLY LIVE | Có luồng webcam và bản xem trước ảnh; upload, quyền Android và chia sẻ thật chưa xác minh. |
| Push, voice, alarm mini-game, top-up tiền thật, tablet | OUT OF SCOPE | Hoãn theo brief. |

Không có màn hình nghiệp vụ nào được xác nhận LIVE ở checkpoint này.
