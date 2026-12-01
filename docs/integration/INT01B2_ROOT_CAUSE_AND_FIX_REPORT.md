# INT-01B.2 — Nguyên nhân và bản sửa

Baseline Primary là `6c80b532a48311a1c8bf40ad4d7782dbcd64bba3`. PR #31 được ghi nhận tại `36117e8a570e2b142d8fd5abbb4df89be3b4ac8b`. Trước thay đổi đã lưu patch nhị phân cho index và working tree, danh mục stash, 322 mục untracked và manifest SHA-256 xác minh 329 mục tại `D:/Development/LifeQuest_Backups/INT01B2_20261130`.

- Auth đi qua `SessionHydrator`, `authApi.refresh`, `authService` và `usersApi.getMe`. Bản cũ kết thúc restore sau lỗi kết nối đầu tiên và thu hồi local session khi gặp lỗi HTTP tạm thời. Bản sửa phân biệt lỗi refresh tạm thời với lỗi định danh, kiểm tra session generation và có thao tác thử lại.
- Profile đi qua /users/me, Users controller/service/repository và UserProfile. Drawer cũ cho chỉnh các trường không nằm trong PATCH và invalidate sai query key. Xem [Profile, Avatar và điều hướng](INT01B2_PROFILE_AVATAR_AND_NAVIGATION.md).
- Task preview cũ gọi callback local để tạo mốc Done, thiếu request execution. Với execution thật, transaction cũ cập nhật QuestExecution và thưởng, bỏ trống Quest.completedAt mà Quest/Epic đang dùng. Bản sửa đồng bộ mốc trong transaction và chiếu execution cũ khi đọc. Xem [Completion và Reward](INT01B2_COMPLETION_AND_REWARD_VERIFICATION.md).
- Habits dùng ngày của máy người dùng và gộp execution theo questId. Bản sửa phân biệt scheduleId và lấy ngày từ scheduledAt, startedAt hoặc completedAt theo thứ tự.
- Bell, Notification Center và Inbox dùng resolver chung. Metadata chỉ cung cấp ID có định dạng cho các route định trước. Fox có đường dẫn tổng hợp. Fox Quick Create và dashboard sheet đợi mutation thành công trước khi chuyển trang.

Phân tích trên lấy từ mã trước khi sửa và đối chiếu với triệu chứng UAT. Bằng chứng chạy trình duyệt/database và phạm vi còn thiếu được ghi riêng trong báo cáo hồi quy.

## Dữ liệu mẫu còn hiển thị

Calendar có Moments ảnh, Social/Journal có Albums và Memories, Messenger preview có hội thoại, cài đặt nhóm có Social Streak, Shared Quest và Habit Duel có preview. Fox và Profile có fixture mang tính trang trí. Các điểm mẫu này thuộc đợt dọn fixture sau tích hợp tương ứng. Task proof live chỉ nhận preview ảnh tại chỗ. Luồng tính thưởng hiện hành dùng execution và ledger trên Backend. Heart tương lai chỉ đọc lịch và execution hợp lệ.

## Tái hiện trên bản cũ và đối chiếu

| UAT | Tái hiện và điểm kiểm tra | Mã đã thay đổi |
|---|---|---|
| 01 | Browser baseline giữ ảnh trong drawer và Header vẫn initials. Browser recovery kiểm thumbnail 320×320, cùng data URL ở Header/Profile và gỡ ảnh về initials. | `ProfileEditDrawer.tsx`, `ProfileBoundaryPage.tsx`, `DesktopHeader.tsx`, `profileAvatarPreview.ts` |
| 02 | Browser baseline nhận HTTP 503 tại refresh, mất danh tính live và hiển thị Profile guest. Test baseline chờ route /login nên exit 1 dù mất danh tính đã xuất hiện trong snapshot. Recovery chạy lại gián đoạn refresh, lỗi 503 có kiểm soát, nhiều reload và hai tab. Backend tích hợp kiểm logout/thu hồi thật. | `providers.tsx`, `authStore.ts`, `httpClient.ts`, `usersApi.ts` |
| 05, 07 | Baseline Friends E2E lịch sử dùng đích /profile chung. Recovery kiểm incoming list, post thật hoặc fallback 403/404, Fox mở Center và số chưa đọc. | `notificationPresentation.ts`, `useNotificationsData.ts`, `NotificationInboxPanel.tsx`, `LiveSocialFeedPanel.tsx`, `useSocialData.ts`, `FoxCompanionRail.tsx` |
| 06 | Browser baseline cho sửa username, reload trả lại username cũ. Recovery giữ username read-only, chỉ PATCH trường thay đổi so với lúc mở editor. PATCH thử từng displayName/title/bio đối chiếu GET và bảng UserProfile. Browser thử lỗi PATCH, reload và đăng nhập lại. | `ProfileEditDrawer.tsx`, `ProfileBoundaryPage.tsx` |
| 08 | Browser baseline nhận POST /quests 201 và vẫn ở Dashboard. Recovery xác nhận route Work Tasks, có Task mới và giữ draft/URL khi lỗi. | `FoxCompanionRail.tsx`, `DashboardSheets.tsx` |
| 09 | Browser baseline có Done sau click lên ảnh local, GET /executions rỗng, F5 mất Done. Recovery giữ ảnh preview và trạng thái execution đã lưu. Backend giữ proof guard. | `TaskEvidenceSection.tsx`, `TaskDetailPage.tsx`, `WorkPage.test.tsx` |
| 10 | API baseline execution COMPLETED còn Quest.completedAt NULL. Ứng viên lưu cùng timestamp, đọc List/Detail khôi phục cả dữ liệu legacy. Browser kiểm Epic 1/1 cả sau reload. | `executionsService.js`, `questsRepository.js`, `TaskDetailPage.tsx` |
| 11 | Truy vết baseline dùng ngày của trình duyệt và map theo Quest. Backend regression và browser recovery kiểm lịch lặp, trùng occurrence, day rollover, reload, Today/Calendar, lịch hủy và proof lỗi. | `HabitsPage.tsx`, `TaskDetailPage.tsx`, `date.ts`, `executionsService.js` |
| 12 | Thử Task MEDIUM trên PostgreSQL QA, 20 XP, 10 Coin, Level 1, mỗi ledger đúng một dòng, timestamp Task và execution khớp. Backend kiểm duplicate/concurrency. Browser mở lộ trình Level 2. | `executionsService.js` và các spec hiện hành về rewards |
