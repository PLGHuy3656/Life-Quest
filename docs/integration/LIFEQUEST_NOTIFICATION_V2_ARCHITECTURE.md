# LifeQuest Notification V2 — Kiến trúc đề xuất

**Trạng thái: đề xuất tại cổng phê duyệt.** Baseline là integration `73f947ed7988f70852d00483750554ef979e64a9` cộng working tree INT-00R.2. Nguồn Socket.IO là `be_api_social@06d3caa3f68cf1cbcb73775b6474100ddbd2760b`, đang ở bước rà bảo mật.

## Bằng chứng hiện có

- PostgreSQL có `Notification` với `readAt`, nội dung và userId. `notificationsRepository.js` truy vấn lịch sử và unread theo user. API list, read-all, read một mục và settings đã mount tại `notificationsRoute.js`. `UserSettings.notificationEnabled` là công tắc tổng hiện hành.
- `eventTypes.js` và `registerNotificationListeners.js` nối domain publishers vào Notification Service trong tiến trình. Các job streak, duo và challenge cũng gọi service trực tiếp. Advisory lock theo user/type chỉ chạy ở luồng có `dedupeSince`. Cơ chế hiện tại chưa có hàng đợi bền hoặc idempotency theo event.
- Model `Device` lưu userId, platform, pushToken và thời gian hoạt động. POST/DELETE device có Bearer, delete kiểm chủ sở hữu. Upsert hiện tìm token theo user, chưa xác lập một installation đang hoạt động cho mỗi token trên toàn hệ thống.
- `front-end/src/hooks/useNotificationsData.ts:22,162–168` có key theo tài khoản, refetch khi focus và polling 45 giây ở nơi bật, ngừng khi chạy nền. Bell, badge, inbox và settings là UI tái sử dụng. Backend regression Notification và mocked E2E Notification đã có ca đạt trong INT-00R.2.
- Nhánh Social có Socket.IO, `notification:new` gửi tới room theo user, cùng room Messenger. Unread Messenger là trạng thái hội thoại riêng với Notification unread. Tìm theo dependency, Compose và schema trên develop, API, Social, AI, Notifications/Jobs và Mobile chưa thấy NiFi, Redis adapter, Firebase Admin hoặc outbox đã nối. Phạm vi này là kiểm tra nguồn, chưa xác minh hạ tầng bên ngoài repo.

## Quyền sở hữu

```mermaid
flowchart LR
  D["Domain mutation"] --> T["PostgreSQL transaction: domain + outbox"]
  T --> R["Backend relay"]
  R --> N["NiFi: validate, route, retry"]
  N --> B["Backend: authorize, persist, dispatch"]
  B --> P["PostgreSQL: notification, read state, delivery"]
  B --> S["Socket.IO rooms"]
  B --> F["Firebase Admin → FCM → Android / APNs"]
  P --> A["REST history and unread"]
  A --> U["Web / Mobile"]
  S --> U
  F --> U
```

Backend chịu trách nhiệm domain, recipient, preferences, permissions và dữ liệu bền. NiFi vận hành orchestration, transform, queue, backpressure, retry và DLQ. PostgreSQL là nguồn chuẩn. Socket truyền tín hiệu đồng bộ, REST phục hồi. Firebase Admin là adapter delivery; NiFi chỉ gọi API tối thiểu. Redis chỉ xem xét nếu nhiều Socket.IO instance cần fanout. Không cần Kafka hoặc RabbitMQ ở cấu hình ban đầu.

## Outbox và cutover theo loại event

Đề xuất bảng `NotificationOutbox` với eventId UUID, envelope version, semantic key unique, trạng thái, availableAt, attempts, leaseUntil/leaseToken, next retry, final disposition và timestamp. Bổ sung `Notification.sourceEventId` nullable và unique theo recipient/event. Bảng `NotificationDelivery` (khi duyệt) có unique notification/channel/destination, state và attempt metadata. Tránh ghi token FCM vào delivery row. `Device` cần installation key, token fingerprint unique trên active bindings, encrypted token, lastSeen và revokedAt. Duyệt index claim theo trạng thái và availableAt. Giữ tệp migration lịch sử.

Domain transaction ghi mutation và outbox cùng lúc. Relay claim theo batch bằng row lock, `SKIP LOCKED`, cấp lease và commit trước HTTP. Sau khi NiFi nhận, lưu submitted kèm deadline nhận kết quả. Chỉ hoàn tất sau callback có receipt được Backend kiểm tra và lưu bền. Mất ACK hoặc crash làm event được gửi lại bằng cùng eventId. Lease token fence chặn worker cũ. Backend xử lý lặp theo unique key. Không gọi lệnh nghiệp vụ, cộng XP hay mua hàng từ consumer.

Với mỗi event type, chọn một đường tạo Notification. Giữ EventBus local cho listener khác. Khi bật outbox cho một loại, chặn tạo Notification trực tiếp từ listener/job cũ bằng cùng cờ server và đối chiếu số lượng theo eventId. Có thể chạy NiFi shadow ở chế độ không ghi delivery. Rollback pause relay hoặc route theo loại, giữ outbox pending; tuyệt đối tránh bật cả hai producer cho cùng occurrence.

## Roadmap và chủ trì đề xuất

| Checkpoint | Đầu ra | Chủ trì và phụ thuộc |
| --- | --- | --- |
| INT-00R.3 | Kiến trúc, schema/event review, NiFi import smoke plan | Owner + Backend + Platform, chốt migration và policy |
| INT-01E.1 | Transactional outbox, idempotency, Feature Flags | Backend, schema duyệt |
| INT-01E.2 | NiFi process group versioned trên Compose riêng | Platform, API nội bộ và secret |
| INT-01E.3 | Socket.IO web realtime trên UI baseline | Backend + Web, room/session đã đạt cổng bảo mật |
| INT-01E.4 | Push adapter FCM và device lifecycle | Backend + Mobile, test project và thiết bị duyệt |
| INT-01E.5 | Reliability, regression, rollback/cutover | QA + Owner |

NiFi, schema, Socket rollout và FCM đều cần phê duyệt trước khi triển khai. INT-00R.2 vẫn BLOCKED vì Media/Socket, policy Habit và browser regression.

## Tài liệu liên quan

- [LIFEQUEST_NOTIFICATION_EVENT_CONTRACT.md](LIFEQUEST_NOTIFICATION_EVENT_CONTRACT.md)
- [LIFEQUEST_NIFI_PIPELINE_DESIGN.md](LIFEQUEST_NIFI_PIPELINE_DESIGN.md)
- [LIFEQUEST_SOCKET_NOTIFICATION_CONTRACT.md](LIFEQUEST_SOCKET_NOTIFICATION_CONTRACT.md)
- [LIFEQUEST_MOBILE_PUSH_CONTRACT.md](LIFEQUEST_MOBILE_PUSH_CONTRACT.md)
- [LIFEQUEST_NOTIFICATION_INFRASTRUCTURE_PLAN.md](LIFEQUEST_NOTIFICATION_INFRASTRUCTURE_PLAN.md)
- [LIFEQUEST_NOTIFICATION_V2_SECURITY_AND_QA.md](LIFEQUEST_NOTIFICATION_V2_SECURITY_AND_QA.md)
