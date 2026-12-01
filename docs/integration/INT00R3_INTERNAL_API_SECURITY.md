# INT-00R.3 — Ranh giới synthetic sink

Sink chỉ có POST \`/synthetic/deliver\`, trên network nội bộ Compose và không publish cổng. Bearer token dài tối thiểu 32 ký tự do owner đặt, so sánh hằng thời gian, không ghi log request hoặc payload. Chỉ nhận event loại TEST với một recipient synthetic, privacy PRIVATE, payload rỗng và tối đa 16 KiB. SQLite có khóa duy nhất eventId và idempotencyKey, transaction khóa trước khi kiểm và ghi.

HTTP trong network cách ly này chỉ cho fixture synthetic. Production cần mTLS hoặc TLS có CA tin cậy, scoped service identity, rate limiting, allowlist event, kiểm quyền và privacy bằng Backend có thẩm quyền. Sink không nối API chính, không có quyền trên PostgreSQL domain. Xác thực này chưa thay user auth và chưa được test qua container network.
