# INT-01I.2 — Chính Sách & Kết Quả QA Chuỗi Đồng Hành Tự Động (Automatic Social Streak)

## 1. Quy Tắc Nghiệp Vụ Cốt Lõi (PostgreSQL-Backed)
- **Tự động khởi tạo theo hội thoại:** Không cần tạo trước Duo, Quest hay Streak thủ công; mỗi hội thoại trực tiếp/nhóm có bản ghi `ConversationStreak`, `ConversationStreakDay`, `ConversationStreakContribution`.
- **Chu kỳ hình thành 3 ngày liên tiếp:** `0/3 -> 1/3 -> 2/3 -> ACTIVE (3) -> 4 -> ...`
- **Ngưỡng đạt ngày:**
  - Hội thoại trực tiếp (`DIRECT`): `2/2` thành viên.
  - Hội thoại nhóm (`GROUP`): `ceil(N / 2)`, tối thiểu `2` thành viên, khóa theo **daily membership snapshot** (`eligibleMemberCount`) và **loại trừ người được mời đang chờ (`PENDING`)**.
- **Múi giờ nghiệp vụ:** `Asia/Ho_Chi_Minh` (UTC+7). Mỗi người tối đa **1 đóng góp/hội thoại/ngày**.
- **Bảo vệ ngày đang mở & Thu hồi tin nhắn:**
  - Trong ngày đang mở (`pendingToday`), chuỗi không bị reset giữa ngày.
  - Thu hồi tin nhắn trong **cùng ngày đang mở** sẽ thu hồi đóng góp (trừ khi còn tin nhắn đủ điều kiện khác chưa thu hồi trong ngày đó — tự động fallback).
  - Thu hồi tin nhắn của **ngày lịch sử đã đóng** tuyệt đối không viết lại lịch sử hay chuỗi.
- **Mất chuỗi không phạt tài nguyên:** Bỏ lỡ ngày đã đóng -> `LOST` (`currentStreak = 0`, `formationDays = 0`), bảo toàn `longestStreak`, **0 trừ Trái tim / 0 trừ Xu**.

## 2. Ma Trận 22 Kịch Bản Kiểm Thử Bắt Buộc (`int01iAcceptance.test.mjs`)
Sử dụng đồng hồ tiêm kiểm thử `x-test-now` (chỉ bật ngoài production, **không bao giờ thay đổi đồng hồ hệ điều hành**):

| # | Kịch bản | Kết quả |
|---|---|---|
| 1 | Direct Ngày 1: A chia sẻ (pending `1/2`, `0/3`), B chia sẻ (`2/2`, `1/3`) | PASS |
| 2 | Direct Ngày 2: cả 2 chia sẻ -> `2/3` (`FORMING`) | PASS |
| 3 | Direct Ngày 3: cả 2 chia sẻ -> `ACTIVE`, `currentStreak=3`, `longestStreak=3` | PASS |
| 4 | Direct Ngày 4: cả 2 chia sẻ -> `ACTIVE`, `currentStreak=4`, `longestStreak=4` | PASS |
| 5 | Trùng lặp trong cùng ngày: A chia sẻ 2 lượt -> vẫn `1/2` | PASS |
| 6 | Hoạt động hoàn thành ngày cũ -> bị từ chối (`400 RETROSPECTIVE_CONTRIBUTION_REJECTED`) | PASS |
| 7 | Chia sẻ Task chưa hoàn thành -> không tính vào Chuỗi | PASS |
| 8 | Bỏ lỡ Ngày 5 -> kiểm tra Ngày 6 -> `LOST`, `currentStreak=0`, giữ `longestStreak=4`, 0 mất Tim/Xu | PASS |
| 9 | Tái hình thành sau `LOST` (3 ngày liên tiếp -> `1/3 -> 2/3 -> ACTIVE 3`, giữ `longestStreak=4`) | PASS |
| 10 | Bảo vệ ngày đang mở (`pendingToday=true`, không reset giữa ngày) | PASS |
| 11 | Thu hồi tin nhắn trong ngày đang mở -> rút đóng góp, hạ về `1/2` và `0/3` | PASS |
| 12 | Thu hồi trong ngày đang mở khi còn tin nhắn hợp lệ dự phòng -> tự fallback giữ đóng góp | PASS |
| 13 | Thu hồi tin nhắn ngày lịch sử đã đóng -> bất biến lịch sử và chuỗi | PASS |
| 14 | Hủy kết bạn -> chặn chia sẻ trực tiếp (`403 NOT_FRIENDS`) | PASS |
| 15 | Nhóm 2 thành viên -> yêu cầu `2/2` | PASS |
| 16 | Nhóm 3 thành viên -> yêu cầu `2/3` | PASS |
| 17 | Nhóm 4 thành viên -> yêu cầu `2/4` | PASS |
| 18 | Nhóm 5 thành viên -> yêu cầu `3/5` (`2/5` chưa đạt, người thứ 3 đạt) | PASS |
| 19 | Nhóm có lời mời `PENDING` -> loại trừ khỏi `eligibleMemberCount` | PASS |
| 20 | Daily membership snapshot: thành viên mới vào sau snapshot giữ nguyên ngưỡng ngày cũ, áp dụng từ ngày kế tiếp | PASS |
| 21 | Ranh giới múi giờ `Asia/Ho_Chi_Minh` (`16:59:59Z` = Ngày 10, `17:00:00Z` = Ngày 11) | PASS |
| 22 | Tranh chấp đồng thời (parallel `shareActivity`) -> chính xác `2/2`, không trùng bản ghi, 0 lỗi 500 | PASS |
