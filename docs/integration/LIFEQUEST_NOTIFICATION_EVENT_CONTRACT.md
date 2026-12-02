# LifeQuest Notification V2 — Hợp đồng event

Đây là hợp đồng đề xuất. Publisher domain tạo event từ dữ liệu server sau kiểm quyền; transaction ghi stable eventId cùng thay đổi nghiệp vụ. Cron dùng khóa theo business day. Fanout dùng một row cho mỗi recipient hoặc sinh các row idempotent từ event nguồn trên Backend. NiFi chuyển ID opaque để Backend xác thực lại ngay khi giao.

```json
{
  "eventId": "UUID do backend tạo",
  "eventType": "friend.request",
  "eventVersion": 1,
  "occurredAt": "2026-11-30T08:00:00Z",
  "actorId": "UUID hoặc null",
  "recipientId": "UUID hoặc null trước khi resolve",
  "resourceType": "friendship",
  "resourceId": "UUID",
  "correlationId": "opaque-request-id",
  "payload": {}
}
```

Giới hạn 16 KiB đề xuất. Allowlist field theo type/version; kiểm RFC 3339 UTC và UUID theo model. Reject trường thêm vào hoặc schema sai. Không chuyển access/refresh token, credential, device token, email, ảnh/URL riêng, mô tả tự do hoặc nội dung Messenger. Consumer dựng template từ dữ liệu được phép, kiểm lại recipient, trạng thái tài nguyên, block, membership và preferences. Envelope gửi lại giữ nguyên byte logic, eventId và semantic key.

**Idempotency và thứ tự.** Unique outbox theo semantic occurrence và recipient. Notification unique theo recipient/event. Delivery unique theo notification/channel/destination version. Sự kiện được xếp theo occurredAt và ID để đọc. Không cần thứ tự toàn cục. Khi có transition liên quan, kiểm trạng thái mới nhất hoặc revision của resource; event cũ không đảo read state mới. Lời mời đã bị hủy hoặc quyền đã mất được ghi suppressed. Giữ audit receipt có thời hạn, không giữ raw payload trong log.

## Inventory nguồn integration

Bảng ghi tên đã có. Cột link/template và TTL là đề xuất V2, dùng template key cùng event type. `T` = retry lỗi tạm thời theo outbox/NiFi; quá TTL ghi expired. Push chỉ dùng khi opt-in và quyền giao còn hợp lệ. Lịch sử in-app có retention riêng, giữ khi push hết hạn.

| Event thực tế và trigger | Recipient | In-app / Push | Category | Khóa occurrence | Deep link đích | TTL giao |
| --- | --- | --- | --- | --- | --- | --- |
| friend.request · Friends send | người nhận | Có / có điều kiện | FRIENDS | friendship + request generation | /friends/requests | 48h · T |
| friend.accepted · Friends accept | người gửi | Có / có điều kiện | FRIENDS | friendship + transition version | /friends | 48h · T |
| social.poke · Friends poke | người nhận | Có / opt-in | SOCIAL | pokeId | /work | 4h · T |
| social.reaction · Social react | chủ bài, trừ actor | Có / mặc định tắt | SOCIAL | reaction occurrence | /notifications | 24h · T |
| social.comment · Social comment | chủ bài, trừ actor | Có / opt-in | SOCIAL | commentId | /notifications | 24h · T |
| duo.invite · Duo invite | người được mời | Có / opt-in | FOX_STREAK | duo + membership transition | /notifications | 48h · T |
| duo.accepted · Duo accept | creator khác actor | Có / opt-in | FOX_STREAK | duo + membership transition | /notifications | 48h · T |
| duo.streak_lost · Duo cron | member bị tác động | Có / mặc định tắt | FOX_STREAK | duo + recipient + business day | /work/habits | 24h · T |
| streak.milestone · Streak service | owner | Có / opt-in | FOX_STREAK | streak + milestone cycle | /work/habits | 24h · T |
| streak.at_risk · Streak cron | owner | Có / opt-in | FOX_STREAK | streak + business day | /work/habits | cuối business day · T |
| streak.frozen · Streak cron | owner | Có / opt-in | FOX_STREAK | streak + business day | /work/habits | 24h · T |
| streak.lost · Streak cron | owner | Có / mặc định tắt | FOX_STREAK | streak + business day | /work/habits | 24h · T |
| challenge.invite · Challenge service | người được mời | Có hiện tại / defer | CHALLENGES | challenge + member transition | /notifications | bằng cửa sổ invite · T |
| challenge.completed · Challenge cron | member | Có hiện tại / defer | CHALLENGES | challenge + member + result version | /notifications | 24h · T |

Recipient luôn là một phần khóa, cùng phiên bản occurrence khi ID có thể tái dùng. Reminder giới hạn day boundary từ policy timezone đã duyệt.

Auth không có notification publisher được xác minh. Task/Habit/Quest ảnh hưởng streak nhưng chưa thấy ba publisher riêng. Moments, Achievements và Fox Companion chưa có publisher thuộc inventory trên. Gamification có realtime `gamification:updated` ở nhánh Social, chưa là notification bền. Messenger nhánh Social có `message:new` và `read_receipt:updated`; cần policy mute/participant trước khi đưa vào outbox, chưa đưa event này vào danh sách active. AI Studio/Memories có integration hoặc analytics tương ứng trên nhánh Social, chưa thấy Notification domain publisher. Legacy Challenge giữ behavior cũ đến khi Owner duyệt, không mở rộng Group Challenge.
