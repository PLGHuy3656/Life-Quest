# INT-01B.1 — Khôi phục Notification V1

## Kết quả rà mã và sửa

- DesktopHeader và AppShell dùng NotificationBellDropdown với bell desktop/mobile riêng. Badge của cả hai cùng ID con. Ba spec trước gọi `notification-bell-btn`/ `notification-unread-badge` của sheet cũ. Selector mới mở bell qua accessible name, đến Center qua link, và scope kiểm badge trong bell desktop để tránh hai instance responsive.
- Lỗi ứng dụng ở `NotificationsPage.tsx`: query đã đọc live nhưng mark một/mark-all và retry vẫn gọi Zustand preview. Center giờ dùng `useNotificationMutations` và TanStack Query scope theo user. Mark một chờ API khi mở thẻ chưa đọc trước điều hướng. Mark all gọi server và vô hiệu hóa cache scope. Retry refetch live, lỗi tải phân biệt với empty. Preview tiếp tục dùng store riêng và không chạy API ngoài chế độ live.
- Không dùng toggle/unread hay dismiss demo với bản ghi live vì Notification V1 không có hai hợp đồng đó. Route giữ bố cục Center, badge, filter và link cài đặt. Mark-read 404 vẫn do Backend thực thi ownership. Social comment có đích an toàn là Feed, không dựng link tới post đã xóa. Notification Inbox Panel cũ còn được giữ cho caller hiện có, dùng query/mutations chung.
- `useNotificationsData.ts` ngừng query khi token chưa đi kèm identity, expose loading/error/retry, còn refetch khi focus và 45 giây foreground. Center remount khi session generation đổi. Không dựng notification giả, realtime hoặc thêm producer.
- `NotificationCardRow.tsx` có attribute notification ID để kiểm account isolation. Giao diện mobile/desktop vẫn giữ bell riêng. Hoạt động đọc REST/Pg không thay schema hay EventBus.

## Ranh giới xác minh

Cases live dùng domain Friend/accept/Poke/Post/reaction/comment với bản ghi server thật, API read/read-all, reload, settings suppression và A→B→A. Case outage chặn đường truyền GET trong Playwright, Retry gọi API thật. Target bài đăng tổng hợp có API xóa và 404, rồi notification mở Feed an toàn; user ngoài không được mutate notification người khác. Polling được kiểm bằng chờ badge đổi sau hoạt động server, trước reload. Center đang dùng trang gần nhất của query V1 và filter client; phân trang toàn lịch sử ở giao diện Center chưa phát triển trong slice này.

Ca thử đầu tìm đúng ID mới nhưng thấy hai badge responsive và strict mode fail. Đã scope vào DesktopHeader, giữ kiểm tra số đếm. Cả ba ca đạt trong lượt live cuối 20/20, exit 0. [Số liệu cuối và exit codes](INT01B1_FULL_REGRESSION_RESULTS.md).

## Preflight và provenance

Integration `73f947ed7988f70852d00483750554ef979e64a9` trên `integration/full-stack-sync`, develop `e1df29bd10c362074b4b8725c807cf2ad3d4b7ec`, main `eebb91325ea724f458979db9f6618cbe275d1d2f`. Trước sửa có 78 staged, 29 unstaged, 5 trùng hai lớp, 361 untracked; khớp bàn giao INT-01B. Stash `int01a-pre-sync-wip-int02e`. Không có unmerged index/MERGE_HEAD. Bốn tệp sửa là Center, CardRow, hook Notifications và Notification Playwright spec.

[Snapshot phục hồi](D:/Development/LifeQuest_Backups/INT01B1_2cf675a1) có patch binary-safe hai lớp, 59 hash kiểm đạt, Git metadata và relevant untracked source/tests. Thử restore chưa chạy. Thư mục này loại private data, ignored env, build untracked và upload. Không gọi restore trên repo đang làm.

Remote-tracking Social được cập nhật `06d3caa → 632a034`, Mobile `b64fa45 → 6f06cd6`. Social thêm hai commit original của VKhamNguyen, bỏ migration 25/11 và export quest-scoped route; private media/typing blockers giữ. So sánh điều hướng, trạng thái, modal, tokens và contract dựa trên Git/source, không cho chạy Social services. Browser evidence chỉ từ integration cô lập. [Ledger](LIFEQUEST_CONTRIBUTOR_COMMIT_LEDGER.md) · [UI matrix](LIFEQUEST_UI_RECONCILIATION_MATRIX.csv).

## WHAT LIFEQUEST HAS NOW — HIỆN TẠI LIFEQUEST ĐÃ CÓ GÌ

[Xem trạng thái tích lũy](LIFEQUEST_CURRENT_SYSTEM_STATUS.md).

Snapshot cuối chứa thêm bốn tệp candidate và SHA-256 đã đối chiếu 4/4. Manifest trước sửa có SHA-256 `8BD5708DED5B493F46D298C284860AFB831CF135DBEA794CF77F21DDFEC2645E`. Spec Notification trước sửa khớp byte với candidate backup INT-01B. Không thấy dấu hiệu chỉnh chồng thêm trong preflight.

Request dùng xác thực bị từ chối nếu generation đổi khi chờ response qua guard sẵn có `STALE_SESSION_RESPONSE` của httpClient. Như vậy callback mở notification không điều hướng từ response cũ sau khi đổi tài khoản. Scope source path trùng giữa Social mới và integration là 50 theo diff paths; đây là danh sách cần review, chưa phải 50 conflict thực tế.

Cuối checkpoint có 78 staged, 30 unstaged, 5 trùng hai lớp và 371 untracked. So với snapshot, Git index không có chênh lệch. Hai lượt git diff --check đều đạt. Repo gốc vẫn ở develop e1df29b và có cùng 10.206 mục status như preflight.
