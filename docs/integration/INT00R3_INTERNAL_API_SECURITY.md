# INT-00R.3 — Ranh giới Synthetic Sink & Bảo mật (RUNTIME_VERIFIED)

- Sink cung cấp `POST /synthetic/deliver` và `GET /synthetic/receipts` (read-only QA inspection), chạy **chỉ trên network nội bộ `poc` (`internal: true`)**, **không publish bất kỳ cổng nào ra host**.
- Bearer token tối thiểu 32 ký tự từ `.env` local (gitignored), so sánh hằng thời gian (`hmac.compare_digest`), không ghi log request/payload/token.
- **Xác minh thực tế trên container network (`lifequest-anti-nifi`):**
  - `POST /synthetic/deliver` thiếu header `Authorization` -> **`401`**
  - `POST /synthetic/deliver` sai Bearer token -> **`401`**
  - `GET /synthetic/receipts` sai Bearer token -> **`401`**
  - `InvokeHTTP` đọc `#{poc.authorization}` qua sensitive dynamic property (`Authorization`) từ Parameter Context `LifeQuest QA`; khi tải xuống flow (`GET /process-groups/{pgId}/download`), **không chứa `POC_TOKEN`** (`secretFreeFlowExport: true`).
  - NiFi Admin API chỉ bind `127.0.0.1:45780:8443`, truy cập qua HTTPS với xác minh chứng chỉ CA (không tắt TLS verification).
- **Ranh giới Production (`INT-01E`):** HTTP nội bộ chỉ dành cho fixture synthetic PoC. Production yêu cầu mTLS/TLS với CA tin cậy, scoped service identity, rate limiting, allowlist event và phân quyền/privacy do Backend có thẩm quyền quyết định; NiFi không bao giờ ghi trực tiếp vào bảng domain PostgreSQL.
