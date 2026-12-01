# LifeQuest — Đối chiếu UI Baseline, Social contributor và MERGE-01

## Nguồn và điều kiện review

| Bản | Định danh | Phạm vi chạy |
| --- | --- | --- |
| Baseline UI | FE-19E, checkout `e1df29bd10c362074b4b8725c807cf2ad3d4b7ec` | Static frontend chỉ đọc. Fixture, không có API. |
| Contributor UI | `be_api_social@632a0343ae570e856f6fe8c60bb050a5c829e630` | Static frontend chỉ đọc. Bản source có API clients nhưng preview chặn HTTP API, Socket.IO, uploads, AI và mọi POST. Backend contributor được đọc bằng Git. |
| Current integrated UI | MERGE-01B `90f8cc9` với delta nhãn Friends | UAT-01 dùng Backend thật trên DB riêng. Messenger ở chế độ preview. |

[LifeQuest Functional Requirements](https://docs.google.com/document/d/1E9iS18cVCkc-OORHaE5CO4xWWd37lia_vX4uXbl03Ak/edit?tab=t.t9p4ii7rs4n0) là nguồn yêu cầu chức năng, bổ sung bởi đề tài mục 3.2 và đặc tả giao diện [FE-19E](../frontend/FE19E_UI_BASELINE_FREEZE_V1.md). Phạm vi P1 và hạng mục chưa nêu được giữ tách để Owner xét. [Scope matrix](LIFEQUEST_FEATURE_SCOPE_PRIORITY_MATRIX.csv)

Mã nguồn gốc chính gồm `7cdcc43512e417b2e5a262852233359d76f67534` (API/Media/realtime/Duo) và `6bb3d4b` (frontend đã nối API/AI). `80810fc` thêm AI client trước đó. `9f29c56` và `632a034` thuộc migration và route Backend. [Ledger contributor](LIFEQUEST_CONTRIBUTOR_COMMIT_LEDGER.md)

## Đối chiếu theo tính năng

| Tính năng, route, component và commit | Baseline / contributor / integration | API, căn cứ yêu cầu và đề xuất | Mức ưu tiên / độ phức tạp |
| --- | --- | --- | --- |
| Private Social, `/`, `SocialFeedSection` / `LiveSocialFeedPanel`, 6bb3d4b + 7cdcc43 | Baseline rich composer và ảnh fixture. Contributor mở rộng composer theo media, feed realtime. MERGE-01 có Feed text với comment/reaction, giao diện giữ hệ token. | FR §13–14 và §12 block. Dùng API `/feed`, `/posts` và authorization trước. Giữ composer hiện hành, chỉ nối tiến trình/Proof sau private media. | P0 / vừa |
| Messenger, `/messages`, `MessagesPage`, `ChatTimeline`, 6bb3d4b + 7cdcc43 | Baseline và MERGE-01 có khung hội thoại mẫu. Contributor nối cuộc hội thoại, message history, trạng thái realtime và attachment. Dùng hình giữa như bằng chứng shell/preview. | `/messages`, conversations, Socket.IO. FR §12–16 yêu cầu quan hệ và trách nhiệm xã hội, thiết kế đề tài nêu chat; không có core Messenger độc lập trong FR. Duyệt INT-00R.2d trước. | P1 pending / cao |
| Group Chat, `/messages`, `ConversationDetailsPanel`, 6bb3d4b + 7cdcc43 | Baseline có group fixture. Contributor thêm thành viên và message nhóm qua API. MERGE-01 không mount route Backend chat. | Conversation membership và server-side revocation. FR §24 xác định Group Streak là P1. Giữ source. Tách quyền nhóm và UX sau khi scope được duyệt. | P1 pending / cao |
| Media Upload, `/`, composer, `mediaApi`, 6bb3d4b + 7cdcc43 | Baseline chọn và xem ảnh nội bộ. Contributor có multipart upload và storage. MERGE-01 chỉ có Feed text. | `/media/upload` cùng storage adapter. FR §11/13 và NFR Media/Storage, Privacy. Chặn URL static với dữ liệu riêng và kiểm download audience. Giữ server gate trước nối UI. | P0 dependency / cao |
| Photo Proof, `/work/tasks/:taskId`, `TaskDetailPage`, `ProofCompletionModal`, 6bb3d4b + 7cdcc43 | Baseline có evidence placeholder. Contributor thêm upload/presentation. MERGE-01 có guard required-proof, chưa có binary workflow. | `/media`, proof metadata, execution completion. FR §11 yêu cầu proof ảnh và private mặc định. Nối vào màn Task có sẵn khi media private và không cấp reward khi fail. | P0 / cao |
| Duo Proof, `/work/quests/duo/:duoId`, `DuoChallengeDetailPage`, 6bb3d4b + 7cdcc43 | Contributor có proof/review riêng và trạng thái Duo. Baseline personal/Duo UX có phần mẫu. UAT không nghiệm thu binary. Đường dẫn đã có ở router contributor. | Duo membership, Proof ACL và policy reward. FR §16 yêu cầu Duo Streak. Hình thức Duo Proof mở rộng cần review. | P1 pending / cao |
| Memories, `SocialMemoriesPanel` / `MemoriesCinemaCard`, 6bb3d4b | Contributor thêm collage/gallery cinema. Baseline có Album/Journal mẫu. MERGE-01 chưa có luồng Memories bền vững. | AI pipeline, media read quyền và consent. FR §11/13 có Proof/private sharing. Cinema/auto montage không thấy yêu cầu core độc lập. | P2 / cao |
| AI Studio, `FoxAiStudioSheet`, 6bb3d4b + 80810fc | Contributor thêm sheet, fallback và plan UI. MERGE-01 giữ scope review ứng viên. | `/ai-api` và `/ai-plans`; FR §24 AI Goal Planner là P1 với preview/edit/accept. Duyệt server-authoritative reward trước nối UI. Không nhận minigame theo whole branch. | P1 pending / cao |
| Notifications, `/notifications`, Bell và Center, 6bb3d4b + 7cdcc43 | Baseline có preview. Contributor nâng client + listener Socket.IO. MERGE-01 có REST, poll, read/all và settings. | FR §21. Giữ Notification V1. Socket/Outbox/NiFi và FCM/APNs đi INT-00R.3 / INT-01E. | P0 V1 / vừa |
| Navigation, responsive và shared component, `AppShell`, `FoxCompanionRail`, `PlayerStatsRail`, 6bb3d4b | Cùng FE-19E nền. Contributor cập nhật rail và entry AI/Memory. Current giữ shell đã duyệt và ghép live data. So desktop 1280×900 và mobile 390×844 trên route tương đương, khác dữ liệu có chú thích. | FE-19E §2. UI bắt buộc phải usable cho feature đã duyệt. Chỉ port component cần contract. Hoãn trang mới và thay đổi trang trí. | P1 UX / vừa |

## Backend-first

1. Kiểm toán và tái sử dụng module Backend nguồn với SHA và tác giả gốc.
2. Chốt lineage, quyền, storage bền vững và business rule. Đóng route unsafe ở server, dùng feature flag server-side nếu cần cho thử nghiệm.
3. Nối UI baseline vào API đã kiểm. Giữ error/load/empty, quyền sở hữu và lifecycle của source đang hoạt động.
4. Hòa giải UI contributor để hoàn thành SRS và tác vụ được duyệt.
5. Giữ phần visual enhancement và tính năng bổ sung trong backlog. Merge nguyên nhánh chỉ khi toàn diff an toàn đúng scope, dùng normal merge rồi chứng minh reachable từ develop.

Ảnh Browser và cách chạy preview được ghi trong [runtime UAT](MERGE01_UAT01_RUNTIME_SETUP.md).

## Ảnh cùng route và viewport

| Màn hình | Baseline UI fixture | Contributor UI fixture | Current integrated UI |
| --- | --- | --- | --- |
| Social desktop | [Ảnh](D:/Development/LifeQuest_UAT01/screenshots/baseline-social-desktop.png) | [Ảnh](D:/Development/LifeQuest_UAT01/screenshots/contributor-social-desktop.png) | [Ảnh](D:/Development/LifeQuest_UAT01/screenshots/integrated-social-desktop.png) |
| Social mobile | [Ảnh](D:/Development/LifeQuest_UAT01/screenshots/baseline-social-mobile.png) | [Ảnh](D:/Development/LifeQuest_UAT01/screenshots/contributor-social-mobile.png) | [Ảnh](D:/Development/LifeQuest_UAT01/screenshots/integrated-social-mobile.png) |
| Messenger desktop | [Ảnh](D:/Development/LifeQuest_UAT01/screenshots/baseline-messages-desktop.png) | [Ảnh](D:/Development/LifeQuest_UAT01/screenshots/contributor-messages-desktop.png) | [Ảnh](D:/Development/LifeQuest_UAT01/screenshots/integrated-messages-desktop.png) |
| Messenger mobile | [Ảnh](D:/Development/LifeQuest_UAT01/screenshots/baseline-messages-mobile.png) | [Ảnh](D:/Development/LifeQuest_UAT01/screenshots/contributor-messages-mobile.png) | [Ảnh](D:/Development/LifeQuest_UAT01/screenshots/integrated-messages-mobile.png) |

Browser không ghi nhận horizontal overflow ở 12 tổ hợp. So ảnh Social thấy contributor thêm AI Studio, alarm, notification vào rail và dùng composer ảnh mẫu. Banner lỗi auth ở hai fixture là do phiên guest và API bị khóa. Integrated shell đọc danh tính và Notification V1 thật. Messenger cả ba ảnh đều dùng conversation mẫu. Baseline và integration có preview card Habit Duel, còn contributor ảnh cùng route hiện Quest invitation chờ API. Các ảnh không xác nhận membership hay persistence của contributor. [Ảnh Friends live sau sửa](D:/Development/LifeQuest_UAT01/screenshots/integrated-profile-friends-desktop.png)
