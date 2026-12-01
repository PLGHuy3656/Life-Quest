# INT-00R.3 — Flow PoC Import & Runtime Verification (RUNTIME_VERIFIED)

- **Artifact:** `infra/nifi-poc/flow.json` — đã xác minh import trực tiếp bằng API `POST /nifi-api/process-groups/{rootId}/process-groups/upload` lên Apache NiFi `2.13.0` (`201 Created`, `4 / 4` processor `VALID`, export round-trip `secretFreeFlowExport: true`).
- **Luồng xử lý:** `GetFile (/poc/inbox)` -> `InvokeHTTP (POST http://sink:8080/synthetic/deliver)` -> `RetryFlowFile (Max 3 retries, Penalize 3s)` -> `InvokeHTTP`; `No Retry` (4xx) và `retries_exceeded`/`failure` -> `PutFile (/poc/dlq, Conflict Resolution = fail)`.
- **Các điểm tương thích NiFi 2.13.0 đã sửa từ runtime thực tế:**
  1. Bắt buộc có `labelIndex: 0` và `zIndex: 0` trên mọi `VersionedConnection` để tránh `NullPointerException` trong `StandardVersionedComponentSynchronizer.updateConnection`.
  2. Khai báo `propertyDescriptors.Authorization` với `sensitive: true, dynamic: true` trên `InvokeHTTP` để tham chiếu hợp lệ tới sensitive parameter `#{poc.authorization}` trong Parameter Context `LifeQuest QA`.
  3. Dùng tên property chính xác của NiFi 2.13.0 `Connection Timeout: 3 secs`, `Socket Read Timeout: 5 secs`, và `penaltyDuration: 3 sec` trên `InvokeHTTP` & `RetryFlowFile`.
- **Chạy kiểm thử tự động toàn bộ 13 kịch bản:** `python infra/nifi-poc/verify_runtime.py --poc-dir infra/nifi-poc` (kiểm giao hàng hợp lệ, duplicate idempotent, malformed -> DLQ, unauthorized 401, outage + backoff + recovery, retries exhausted -> DLQ, controlled replay idempotent, restart persistence, và `--force-recreate` persistence bằng đối chiếu chính xác `eventId`).
