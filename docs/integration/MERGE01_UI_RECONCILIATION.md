# MERGE-01 — Đối chiếu giao diện

| Khu vực | Giữ và hòa giải | Hoãn |
| --- | --- | --- |
| Auth | Giao diện chuẩn cùng token và shell. Giữ login, rotation, restore, logout và chặn phản hồi request cũ. | Biến thể đăng ký/onboarding Mobile riêng. |
| Profile | Giữ trình chỉnh sửa chung, trạng thái tải/lỗi, tab Friends và tóm tắt công khai theo luồng Friends. Chỉ lưu các trường được Backend hỗ trợ. | Upload avatar và Album privacy đầy đủ. |
| Friends | Giữ modal hiện có và adapter live, hủy lời mời đi, danh sách blocked của owner và unblock. | Trộn toàn bộ thay đổi UI ngoài scope ở API hoặc Mobile. |
| Bell, Center | Giữ thiết kế và điều hướng shared shell, badge REST/polling, đọc một hoặc tất cả, lỗi/thử lại và fallback an toàn. | Listener Socket.IO, thiết kế V2 và mobile push. |
| Feed và navigation | Giữ text Feed live đã được duyệt, dùng cùng route cho thông báo và QA tác nghiệp. Giữ shell và design tokens. | Messenger, media, collage/Memories, AI Studio và mobile navigation. |

Đã đối chiếu trực tiếp với develop, fix/FE, api_fe_be, Social và Mobile. [Ma trận giao diện](LIFEQUEST_UI_RECONCILIATION_MATRIX.csv). Ảnh trình duyệt thực và kết quả cuối ở [hồ sơ regression](MERGE01_FULL_REGRESSION_RESULTS.md).

Bộ live 20/20 đã tạo 46 ảnh PNG trên ứng viên. Kiểm tay hai ảnh 1280×900 cho thấy Notification Center có bốn hàng chưa đọc và badge 4, tab Friends có quan hệ đã chấp nhận và Fox render. Profile còn dòng mô tả “xem trước cục bộ” trong tab dùng dữ liệu live. Giữ nguyên giao diện đã duyệt ở checkpoint này, ghi nhận wording để xử lý trong slice UI phù hợp.

- [Đăng nhập](D:/Development/LifeQuest_Backups/MERGE01_20261130/regression-browser/screenshots/auth-profile-settings.live.spec.ts/01-login.png)
- [Hồ sơ](D:/Development/LifeQuest_Backups/MERGE01_20261130/regression-browser/screenshots/auth-profile-settings.live.spec.ts/04-profile.png)
- [Friends đã chấp nhận](D:/Development/LifeQuest_Backups/MERGE01_20261130/regression-browser/screenshots/friends-social.live.spec.ts/04-friends-list-accepted.png)
- [Notification Center](D:/Development/LifeQuest_Backups/MERGE01_20261130/regression-browser/screenshots/notifications.live.spec.ts/03-notification-list-unread.png)
