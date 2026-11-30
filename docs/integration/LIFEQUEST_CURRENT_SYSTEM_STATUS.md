# WHAT LIFEQUEST HAS NOW — HIỆN TẠI LIFEQUEST ĐÃ CÓ GÌ

Mốc INT-01B.1. Trạng thái chức năng tách với runtime và publication. Xem [runtime](LIFEQUEST_CURRENT_RUNTIME_STATUS.md), [regression](INT01B1_FULL_REGRESSION_RESULTS.md) và [ma trận gap](INT01B_UPDATED_BACKEND_GAP_MATRIX.csv) để biết phạm vi xác minh.

## A. Mới hoàn thành

Notification Center live lấy lịch sử và unread từ query backend theo account. Mark một/all và Retry gọi dịch vụ REST có sẵn. Preview vẫn tách khỏi live. E2E dùng bell hiện tại và theo dõi EventBus/polling, settings, navigation, persistence và isolation. Đã ghi kế hoạch lịch sử merge và hai ma trận nhánh. Scope cuối ở [báo cáo Notification](INT01B1_NOTIFICATION_REGRESSION_RECOVERY.md).

## B. Frontend hiện tại

| Khu vực | Ranh giới |
| --- | --- |
| Landing, shell, auth, loading, settings | Landing/shell local UI. Đăng nhập, session restore và settings hỗ trợ LIVE_VERIFIED; forgot/reset còn contract TODO. |
| Dashboard và rail | Today, XP/Coin, quyền truy cập backend và Feed text đã nối. Các khung preview chỉ có ở chế độ demo hoặc phần chưa có API. |
| Profile & Friends | LIVE_VERIFIED cho own profile và các trường hỗ trợ, public peer summary, search và vòng đời Friends. Avatar upload, badge/Album privacy chưa đầy đủ. |
| Work Tasks, Habit, Quest/Goal/Milestone, Calendar/Today | LIVE_VERIFIED theo regression hiện có. Focus UI và photo evidence chưa có luồng media live đầy đủ. Habit backfill còn gap. |
| Notifications | Backend REST/DB và web polling V1, readiness cụ thể trong báo cáo regression. Web Push và realtime notification chưa deploy. |
| Social, collaboration, challenge | Text Feed/reactions/comments đã nối. Task Collaboration, Shared Quest, Habit Duel và Social Streak chủ yếu MOCK_ONLY. |
| Messenger, Album/Journal, Moments, media preview | MOCK_ONLY hoặc chưa có contract live ở integration. Messenger live, Duo Proof và Memories chỉ có source contributor. |
| Shop/Wallet/Wardrobe | Wallet/XP có phần live. Catalog/cosmetic UI và checkout có preview. Purchase integrity chưa nghiệm thu. |
| Fox/voice | Fox V2 Gate I đang dùng WebGL/GLB với fallback. Voice/demo và AI Studio chưa có provider live được kiểm ở integration. |

## C. Backend hiện tại

PostgreSQL/Prisma là dữ liệu chính. Backend mount Auth, Users, Goals/Milestones/Quests, Schedules/Today, Executions/Focus, Proof metadata, Gamification/Rewards/Inventory/Achievements, Streak, Friends/Pokes, Social/Duo/Challenges, Notifications/Devices, Analytics/Recommendations/AI Plans và Admin/Reports. Thực thi từng API ngoài nhóm regression chưa mặc định LIVE_VERIFIED.

## D. Database và storage

| Dữ liệu | Schema/API/persistence | Kiểm runtime hiện tại | Recreate / backup / restore |
| --- | --- | --- | --- |
| Auth/session, profile/settings | User, Session, UserProfile/UserSettings và REST | Login/reload/ownership và lưu profile | Named volume demo có storage. Chưa test recreate/recovery dữ liệu thật. |
| Friends | Friendship/Poke và REST | Ba tài khoản, transition, persisted reload | Tương tự volume PostgreSQL. |
| Tasks/Habits/Quests/Calendar | Quest/Goal/Milestone/QuestSchedule/Execution; Calendar derive Today/Schedules | Regression tạo/đọc/chạy, guard và lịch | Demo volume giữ DB. Nâng cấp có dữ liệu chưa xác minh. |
| Streak, XP, Coin, rewards | StreakRule/Streak, UserGamification, XP/Coin ledger, RewardItem/Inventory | Ledger/summary/streak có tests. Historical Habit và Shop integrity còn mở | Chưa test restore ledger. |
| Notifications | Notification.readAt/Device/UserSettings và REST | DB, EventBus, owner, settings, read-state | Named volume hiện có. Chưa recreate để chứng minh retention. |
| Photo Proof/Media | Media/QuestProof metadata và REST link proof | Required proof guard đạt; binary upload/read chưa được duyệt | Demo backend không mount uploads. Contributor disk volume khác, restore chưa kiểm. |
| Messenger | Schema và API có trên Social branch | Không chạy stack Social | Chưa có persistence dùng chung hay restore test. |
| Memories/Moments/Albums | Collage nguồn Social; Moments, Albums và ảnh lưu thiếu durable CRUD tích hợp | Preview và source review | Chưa xác minh lưu trữ/bản sao. |

13 migration đã áp dụng trên QA, drift 0. Chuỗi 19 SQL trước là nghiên cứu. Demo named volume được audit, không sửa. Snapshot checkpoint chứa code/Git metadata; không tìm thấy DB dump đã xác minh trong recovery directory. Restore dữ liệu thật chưa chạy.

## E. Công nghệ

| Trạng thái | Thành phần |
| --- | --- |
| IMPLEMENTED_IN_INTEGRATION | React 18, TypeScript 5.6, Vite 5.4, Zustand 5, TanStack Query 5, Node 24 trong QA, Express 5, PostgreSQL 18, Prisma 7.10, Docker, EventBus và polling |
| SOURCE_EXISTS_ON_CONTRIBUTOR_BRANCH | Socket.IO, Gemini/AI Pipeline + fallback, mobile UI Vite/React prototypes |
| DESIGN_ONLY | Transactional Outbox, NiFi, FCM/APNs, Redis khi cần scale |
| NOT_IMPLEMENTED / chưa thấy | Rive trong dependency frontend hiện tại; Mobile native runtime/ push app chưa xác minh. |

## F. Runtime

Demo RUNNING và tách khỏi ứng viên. QA chạy riêng trong phiên test, không có deployment mới. URL/ports và lệnh ở [runtime](LIFEQUEST_CURRENT_RUNTIME_STATUS.md). Phát hành và demo thủ công chưa duyệt.

## G. Git và contributor integration

Integration `73f947e` trên `integration/full-stack-sync`, develop `e1df29b`, main `eebb913`, API `5e21e2a`, Social `632a034`. Thay đổi chủ yếu LOCAL_ONLY. Không có merge/PR checkpoint. Source gốc và ancestry ở [ledger](LIFEQUEST_CONTRIBUTOR_COMMIT_LEDGER.md).

## H. Còn thiếu

- NOT_IMPLEMENTED hoặc chưa đưa vào chung: Moments/Album/saved photo, durable collaboration/Social Streak, Mobile Push.
- SOURCE_EXISTS_ON_CONTRIBUTOR_BRANCH: Messenger, Duo Proof, Memories/AI Studio, giao diện Mobile.
- SECURITY_BLOCKED: Media static, Socket typing/room/session. AI Plan reward cần server-authoritative.
- MIGRATION_BLOCKED: DDL trùng và data-preserving upgrade chưa chốt. Shop atomic purchase và policy Habit check-in cần review.
- UI inconsistencies: cần so cùng dữ liệu và viewport trước chuẩn hóa Social/Messenger/AI extensions.
- Runtime gaps: recreate/restore, upgrade có dữ liệu, private media và Socket chưa kiểm an toàn.
- DESIGN_ONLY: NiFi/Outbox/FCM. Giữ INT-00R.3 và INT-01E.1–5.

## I. QA

Ứng viên đạt Backend 22/22, Vitest 166/166, Playwright mocked 47/47 và live 20/20. Notification V1 và Profile/Friends đã xác minh live trên stack QA cô lập. QA đã dừng. Phạm vi và exit code tại [INT-01B.1 full regression](INT01B1_FULL_REGRESSION_RESULTS.md). Chỉ dùng xác minh runtime đã thực hiện cho nhánh integrity.

## J. Checkpoint tiếp

Duyệt MERGE01 slice Auth/Profile/Friends/Notification V1 và lineage migration, sau đó dựng ứng viên sạch theo [kế hoạch](MERGE01_DEVELOP_INTEGRATION_PLAN.md). Approval của Owner cần trước Git publish hoặc hạ tầng. Media/Socket và Notification V2 giữ các cổng riêng.

## Tài liệu liên quan

- [Khôi phục Notification V1](INT01B1_NOTIFICATION_REGRESSION_RECOVERY.md)
- [Trạng thái runtime và startup](LIFEQUEST_CURRENT_RUNTIME_STATUS.md)
- [Chính sách tích hợp](LIFEQUEST_PROGRESSIVE_INTEGRATION_POLICY.md)
- [Ledger commit](LIFEQUEST_CONTRIBUTOR_COMMIT_LEDGER.md)
- [Ma trận feature contributor](LIFEQUEST_CONTRIBUTOR_FEATURE_MATRIX.csv)
- [Ma trận UI reconciliation](LIFEQUEST_UI_RECONCILIATION_MATRIX.csv)
- [Quyết định xung đột đang đề xuất](LIFEQUEST_MERGE_CONFLICT_DECISION_LOG.md)
- [MERGE01](MERGE01_DEVELOP_INTEGRATION_PLAN.md)

## MERGE-01 và các checkpoint đang mở

| Checkpoint | Kết quả hiện tại | Công việc còn lại |
| --- | --- | --- |
| MERGE-01 | Workspace cô lập từ develop. Owner duyệt phụ thuộc INT-01B.1 cho Feed văn bản, Productivity, XP/Coin và job. PR proposal nội bộ `PR_PREPARED`. | Phê duyệt cổng migration và publication. Xác nhận lineage môi trường đích. |
| INT-00R.2 | **ĐANG MỞ**. 2a Friends Backend có bằng chứng live từ INT-01B; 2b trùng cổng migration của MERGE-01 và có upgrade/restore tổng hợp. | Xác nhận lịch sử môi trường đích và duyệt quy trình đã thử cho develop failed trong 2b. Tiếp tục 2c Media control, 2d Messenger/Socket, 2e Duo Proof/Memories, 2f AI/reward, 2g đồng bộ cuối và ancestry. |
| INT-00R.3 | **ĐANG MỞ, DESIGN_ONLY**. Có kiến trúc và tài liệu hợp đồng. 3a đã đối chiếu NiFi 2.13.0 và Java 21 từ Apache ở mức tài liệu. | Còn kiểm compatibility thực, Compose NiFi, flow versioned/importable, queue retry/restart và contract Outbox/Socket/FCM. LifeQuest chưa có NiFi đang chạy. |

Demo `lifequest-int01a2` giữ Backend localhost:3000 và PostgreSQL private với named volume `lifequest-int01a2_lifequest_int01a2_pgdata`. Backend demo chưa mount uploads. QA MERGE-01 dùng PostgreSQL 18.7 tmpfs, migration và Browser chạy với wrapper riêng. Candidate chưa deploy. Messenger, Media, Duo Proof, Memories/AI và Mobile giữ `SOURCE_EXISTS_ON_CONTRIBUTOR_BRANCH`. Media và Socket có gate `SECURITY_BLOCKED`. Deploy trực tiếp còn `MIGRATION_BLOCKED` cho môi trường có bản ghi lỗi. Phương án Prisma resolve đã đạt trên fixture đúng tiền tố, cần DB owner duyệt cho môi trường thật. Xem [QA dữ liệu](MERGE01_DATABASE_UPGRADE_AND_RESTORE_QA.md) và [PR proposal](MERGE01_PR_PROPOSAL.md).

### Phiên bản thực tế của ứng viên MERGE-01

Frontend dùng React 18.3.1, TypeScript 5.6.3, Vite 5.4.21, Zustand 5.1.0, TanStack Query 5.108.2 và Playwright 1.65.1. QA Backend dùng Node 24.21.0, Express 5.3.0, Prisma 7.10.1, pg 8.23.1, node-cron 4.6.0. Compose 5.1.4 trên Docker Engine 29.5.2. PostgreSQL demo và QA cùng báo 18.7. Compose có hai bridge riêng trong phiên QA. Notification V2 tiếp tục DESIGN_ONLY.

### Kết quả chốt MERGE-01

Commit ứng dụng đã kiểm thử `e83bf2b1db69fc0cd6254e85e557a2adf2e77a87`. Auth, Profile, Friends và Notification V1 **LIVE_VERIFIED** trên ứng viên cô lập. Backend 22/22, Vitest 166/166, mocked 47/47, live 20/20, cách ly 5/5 và Fox Gate I 32/32. QA **STOPPED**. Demo **RUNNING** và ứng viên **NOT_DEPLOYED**. Git **LOCAL_ONLY** với proposal **PR_PREPARED**. Không đổi branch develop.

INT-00R.2b có bằng chứng hoàn tất thử nghiệm tổng hợp trong MERGE-01. Giữ INT-00R.2 mở cho xác nhận dữ liệu đích và 2c–2g. Giữ INT-00R.3 mở cho 3a–3e. Sau khi xác nhận lineage DB đích, chờ Owner duyệt publication MERGE-01 trước bước PR. Xem [regression](MERGE01_FULL_REGRESSION_RESULTS.md) và [roadmap](LIFEQUEST_PROGRESSIVE_INTEGRATION_POLICY.md).
