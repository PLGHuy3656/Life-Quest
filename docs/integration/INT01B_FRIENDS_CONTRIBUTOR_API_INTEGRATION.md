# INT-01B — API Friends của contributor

Phạm vi INT-00R.2 được nghiệm thu từng phần: ba API Friends, kiểm thử ba tài khoản lúc đó, 13 migration, drift 0, Vitest và Fox Gate I. Release toàn stack vẫn BLOCKED. INT-01B dùng backend tích hợp sẵn từ `api_fe_be@5e21e2aca4227abe97d5e1e0d91f4d23cb8ad6c6` trên integration `73f947ed7988f70852d00483750554ef979e64a9`. Protected develop là `e1df29bd10c362074b4b8725c807cf2ad3d4b7ec`.

## Profile và Friends

| Luồng | Contract và xử lý |
| --- | --- |
| Identity và hồ sơ của mình | Auth live hiện có, `GET /users/me`, `PATCH /users/me` chỉ displayName, bio, title. Không giả vờ lưu avatar hoặc các trường chưa có contract. |
| Xem hồ sơ khác | Friends live dùng UUID. UI gọi projection công khai và kiểm xem user có còn xuất hiện trong discovery đã scope theo viewer. Chỉ hiển thị tên, username và title. Thao tác quan hệ về Friends Hub. Trình bày demo vẫn dùng fixture trong phiên demo. |
| Discovery/list | `GET /friends/search?q=`, `GET /friends` và `GET /friend-requests?type=incoming/outgoing`, giữ send/accept/reject/remove/block hiện có. |
| Hủy | `DELETE /friend-requests/:requestId`. Dùng request ID từ outgoing/query kết quả. Không gửi user ID thay thế. |
| Danh sách chặn | `GET /friends/blocked`. Adapter dùng blockedUserId, relation BLOCKED. Dialog phân biệt loading, lỗi và danh sách rỗng. |
| Bỏ chặn | `POST /friends/:friendId/unblock`. Refetch theo account, backend chuyển DECLINED. Không tự phục hồi quan hệ. |
| Account switch | Queries Friends chỉ bật khi có token và ID. Key theo account, remount hub theo session generation và chặn render demo trong lúc restore. Mutations vô hiệu hóa cache Friends/Social/Notifications của account tương ứng. |

`FriendsHubPage`, `FriendDialogs`, `friendsLiveAdapter`, `friendsApi`, `useFriendsData` và `ProfileBoundaryPage` chứa thay đổi UI/contract. Test cô lập và sửa regression nằm trong `backend/tests`, `front-end/e2e-live`, `playwright.live.config.ts`, `e2e/dashboard.spec.ts` và `HabitDuelStreakSheet.tsx`. Không thay schema, Reward Policy V1 hoặc transport Notification. UI profile công khai không mở rộng quyền riêng tư backend của endpoint public vốn có.

Backup trước sửa: [INT01B_Friends_609c1bf4](D:/Development/LifeQuest_Backups/INT01B_Friends_609c1bf4). Kết quả các ca chạy và phân loại cuối ở [regression](INT01B_FULL_REGRESSION_RESULTS.md). Cách ly ở [test environment](INT01B_TEST_ENVIRONMENT_ISOLATION.md).

## Handoff

TV1 giữ Media private read, Socket room/session revocation, Messenger, Duo Proof, migration với dữ liệu thật, Shop transaction và Habit XP sau phê duyệt. TV3 giữ AI Plan mapping phía server, Memories, Moments, Albums, ảnh lưu và chia sẻ riêng. [Vấn đề Habit](INT01B_HISTORICAL_HABIT_REWARD_ISSUE.md) · [INT-00R.3](INT00R3_NOTIFICATION_READINESS_HANDOFF.md).

## Đường dẫn mã và test của checkpoint

- `backend/tests/integration/friendsAndSocial.test.mjs`
- `backend/tests/integration/habitCalendarStreak.test.mjs`
- `backend/tests/integration/notificationsAndJobs.test.mjs`
- `backend/tests/integration/notificationsLiveAndReliability.test.mjs`
- `backend/tests/integration/questMilestoneAndAuth.test.mjs`
- `backend/tests/integration/rewardPolicyV1.test.mjs`
- `backend/tests/integration/rewardsAndExecutions.test.mjs`
- `backend/tests/integration/taskHabitQuestRegression.test.mjs`
- `backend/tests/support/disposableServer.mjs`
- `backend/tests/support/liveIsolation.mjs`
- `front-end/e2e-live/auth-profile-settings.live.spec.ts`
- `front-end/e2e-live/friends-social.live.spec.ts`
- `front-end/e2e-live/globalSetup.ts`
- `front-end/e2e-live/habit-calendar-streak.live.spec.ts`
- `front-end/e2e-live/isolation.ts`
- `front-end/e2e-live/notifications.live.spec.ts`
- `front-end/e2e-live/productivity.live.spec.ts`
- `front-end/e2e-live/task-habit-quest.live.spec.ts`
- `front-end/e2e-live/xp-coin-sync.live.spec.ts`
- `front-end/e2e/dashboard.spec.ts`
- `front-end/playwright.live.config.ts`
- `front-end/src/features/collaboration/HabitDuelStreakSheet.tsx`
- `front-end/src/features/friends/FriendDialogs.tsx`
- `front-end/src/features/friends/FriendsHubPage.tsx`
- `front-end/src/features/friends/friendsLiveAdapter.ts`
- `front-end/src/features/profile/ProfileBoundaryPage.tsx`
- `front-end/src/hooks/useFriendsData.ts`
- `front-end/src/services/api/friendsApi.ts`


**Phạm vi runtime đã xác minh:** Profile đọc/lưu và khôi phục phiên, Friends đủ vòng đời với ba tài khoản trên disposable PostgreSQL. Các phần preview nâng cao như Moments, Album và Avatar upload vẫn theo handoff riêng. Xem số liệu cuối trong báo cáo regression.

## Git tại cổng INT-01B

Trước: 78 staged, 26 unstaged, 5 tệp có ở cả hai lớp, 351 untracked. Sau: 78 staged, 29 unstaged, 5 ở cả hai lớp, 361 untracked. Entry index khớp 100%, không có unmerged entry hay MERGE_HEAD. HEAD hai worktree như trên. Stash `int01a-pre-sync-wip-int02e` còn nguyên. Diff checks đạt. Backup có tệp trước sửa và snapshot candidate 28 tệp kèm SHA-256. Docker disposable đã dừng riêng sau QA.
