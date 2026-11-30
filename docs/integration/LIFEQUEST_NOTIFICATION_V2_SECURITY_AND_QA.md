# LifeQuest Notification V2 — Bảo mật và kế hoạch QA

**Hiện trạng:** QA trong INT-00R.2 xác nhận Notification REST/EventBus cũ qua nhóm test PostgreSQL, QA web mocked có ca Notification đạt. Socket nhánh Social, NiFi và push chưa runtime-verified. Media static, Socket typing membership và policy XP lịch sử là blocker hiện tại. Thiết kế này không thay đổi các kết quả đó.

| Gate | Kiểm thử bắt buộc | Điều kiện đạt |
| --- | --- | --- |
| Domain/outbox | Rollback nghiệp vụ, commit rồi restart, workers cùng claim, lease hết hạn | Không có event khi rollback. Event commit có thể recover, không lặp nghiệp vụ hoặc XP/Coin/purchase. |
| NiFi | Outage, restart có queue, backpressure, bad schema, Backend timeout, retry exhaustion | Khôi phục được backlog, DLQ có reason/correlation, replay có quyền, không giữ raw secrets/payload. |
| Idempotency | Cùng event giao nhiều lần, ACK mất, 429/5xx, read revision cũ | Một Notification theo event/recipient, ledger không lặp, UI/toast dedup, read không quay lui. |
| Privacy | Sai recipient, block/unfriend/leave khi event chờ, prefs đổi, expiry | Backend từ chối hoặc suppress, không emit/push sang tài khoản thiết bị cũ. |
| Socket | Ba tài khoản, hai thiết bị, unauthorized room, reconnect, logout, token expiry, lặp event | Room đúng session, user C không nhận hoặc điều khiển UI, read/unread đồng bộ, REST recover. |
| FCM | Mock invalid/rotated token, cooldown, quiet hours, logout, ambiguous send | Unlink đúng destination, retry/expire, không double toast, không tiết lộ nội dung lock-screen. Android/iOS thật chỉ báo đạt sau test-device được duyệt. |
| Web | Bell/inbox/settings hiện có, badge, internal links, poll fallback, account-switch | UI baseline giữ nguyên, dữ liệu query tách account, count có thể phục hồi từ REST. |
| Vận hành | Volume restore, graceful shutdown, secrets rotate, rollback per-type | Không làm mất event bền, reprocess kiểm authorization/TTL, duy trì lịch sử và không dùng demo volume. |

Tách unit (schema/key/TTL), contract (internal APIs), PostgreSQL integration, Socket setup thật, NiFi restart thật và adapter giả. Ghi chính xác SHA, cấu hình hạ tầng, test counts và log đã redact. Không dùng default port/Compose fixture nếu chưa kiểm source hardcode. Cấu hình CI fail sớm khi DB target hoặc service identity ngoài allowlist disposable.

Backend chịu business/auth và review schema; Platform chịu NiFi/TLS/backup; Web chịu state/events; Mobile chịu iOS/Android và device lifecycle; QA chạy ma trận; Owner duyệt retention, policy push, quiet hours, personal data và cutover. Mở INT-00R.3 để duyệt thiết kế, sau đó INT-01E.1–5 theo thứ tự được mô tả trong kiến trúc.
