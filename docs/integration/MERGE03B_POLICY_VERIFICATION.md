# MERGE-03B — Báo Cáo Kiểm Chứng Chính Sách (Test-Clock, Social Streak, Group Quest, Security)

## 1. Bảo Mật Đồng Hồ Kiểm Thử (`testClock.js` — Đã Khắc Phục Triệt Để)
- **Vấn đề phát hiện khi rà soát INT-01I:** Trước đó `x-test-now` chỉ kiểm tra `NODE_ENV === 'production' && ALLOW_TEST_CLOCK !== 'true'`, có nguy cơ bị vượt qua nếu `NODE_ENV` không phải `production` hoặc không có bí mật phía server. Ngoài ra `finalizeChallenge` chưa chặn hoàn tất trước thời điểm `endAt`.
- **Biện pháp khắc phục trong MERGE-03B:**
  - Tạo [testClock.js](file:///D:/Development/LifeQuest_Worktrees/Merge03B/backend/src/common/utils/testClock.js): `resolveTestClock(req)` **chỉ hoạt động** khi đồng thời thỏa 4 điều kiện: `NODE_ENV === 'test'`, `ALLOW_TEST_CLOCK === 'true'`, `TEST_CLOCK_SECRET` (>= 16 ký tự), và header `x-test-clock-secret` khớp chính xác.
  - Áp dụng thống nhất cho cả `collaborationController.js` và `messagesRoute.js`.
  - Bổ sung kiểm tra `if (now < challenge.endAt) throw 400 CHALLENGE_NOT_ENDED` trong `finalizeChallenge`.
  - Primary Docker (`docker-compose.primary.yml`) chạy `NODE_ENV=production`, `BUILD_MODE=production` và không cấu hình bất kỳ biến test-clock nào.
  - **Kiểm thử tiêu cực (`int01iAcceptance.test.mjs` — Test 4):** Xác nhận request không tin cậy không thể lùi ngày chia sẻ (`400 RETROSPECTIVE_CONTRIBUTION_REJECTED`), không thể tua tương lai Social Streak, không thể chốt sớm Challenge (`400 CHALLENGE_NOT_ENDED`), và `resolveTestClock` luôn trả `undefined` khi `NODE_ENV` là `production` hoặc `development`.

## 2. Chính Sách Chuỗi Đồng Hành Tự Động (Automatic Social Streak)
- Tự động khởi tạo theo hội thoại (`ConversationStreak`), không cần Duo/Quest/Streak sẵn.
- Chu kỳ 3 ngày liên tiếp (`0/3 -> 1/3 -> 2/3 -> ACTIVE 3 -> 4...`), múi giờ `Asia/Ho_Chi_Minh`.
- Direct: `2/2` thành viên; Group: `ceil(N/2)` tối thiểu `2`, khóa theo daily membership snapshot và loại trừ người đang chờ mời (`PENDING`).
- Tối đa 1 đóng góp/người/hội thoại/ngày; không chấp nhận đóng góp hồi tố; 0 XP/Xu thưởng phụ; 0 trừ Trái tim khi mất chuỗi; bảo toàn `longestStreak`.
- Thu hồi tin nhắn cùng ngày đang mở: thu hồi đóng góp trừ khi còn tin nhắn hợp lệ dự phòng (fallback); thu hồi tin nhắn ngày đã đóng: lịch sử bất biến.
- **Đối soát định kỳ & khởi động lại (`reconcileAllSocialStreaks`):** Đã đăng ký cron `00:20` hàng ngày và startup reconcile sau 5 giây trong `backend/src/jobs/index.js` (idempotent, theo thứ tự thời gian, không cần người dùng tương tác mới sửa chuỗi quá hạn).

## 3. Chính Sách Quest Nhóm Hợp Tác vs Thách Đấu Nhóm (Không Đặt Cược)
- **Group Quest (`GroupQuest` / `GroupQuestParticipant`):** Gắn với `Goal` thật của trưởng nhóm trong hội thoại `GROUP`, yêu cầu chấp nhận rõ ràng (`PENDING -> ACCEPTED | REJECTED`), thành viên ghi nhận đóng góp bằng `executionId` đã hoàn thành thuộc sở hữu của chính họ, tiến độ tổng (`totalCompletedCount`) tính dẫn xuất từ PostgreSQL, **0 thưởng nhóm tự phát minh**.
- **Duo & Group Challenge (`Challenge` + `ChallengeProgressLog`):** Chế độ `DUO` (1v1) hoặc `GROUP`, hoàn toàn **0 đặt cược Xu / 0 escrow / 0 chuyển Xu**, idempotency theo `executionId`, chốt kết quả `WIN` / `DRAW` / `INCOMPLETE` / `EXPIRED` chỉ sau `endAt`.
- **Giới hạn minh bạch:** Phân công Task con tự động giữa các thành viên (task assignment workflow) và quản lý vai trò chi tiết trong Group Quest hiện ở mức theo dõi đóng góp cá nhân gắn vào `GroupQuest` (chưa tạo/gán Task sang tài khoản người khác để bảo vệ ranh giới quyền riêng tư).

## 4. Bảo Mật Chia Sẻ Hoạt Động & Ảnh Minh Chứng (`/api/v1/media/proofs/:mediaId?messageId=`)
- Tái sử dụng `LOCAL_PRIVATE_V1` không nhân bản byte ảnh.
- Kiểm tra động trong transaction: `messageId` hợp lệ, chưa `deletedAt`/`recalledAt`, `activityRefType === 'COMPLETED_EXECUTION'`, `metadata.includeProof === true`, người xem là thành viên đang hoạt động (tôn trọng `joinedAt` của nhóm và `dissolvedAt`), và `questProof` thuộc đúng `executionId`.
- Người ngoài, `messageId` giả mạo hoặc tin nhắn đã thu hồi đều bị từ chối `404`.
