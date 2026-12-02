# INT-00R.3 — Retry và DLQ (RUNTIME_VERIFIED)

- **Trạng thái:** **`PASS — RUNTIME_VERIFIED`** trên Apache NiFi `2.13.0` (`lifequest-anti-nifi`) bởi `infra/nifi-poc/verify_runtime.py`.
- **Cấu hình đã xác minh runtime:**
  - `InvokeHTTP` (`Connection Timeout = 3 secs`, `Socket Read Timeout = 5 secs`, `penaltyDuration = 3 sec`):
    - `2xx` -> `Response`/`Original` auto-terminated.
    - `4xx` (như `400` malformed, `401` unauthorized) -> `No Retry` -> `PutFile` (`/poc/dlq`).
    - Lỗi kết nối / `5xx` -> `Failure` / `Retry` -> `RetryFlowFile`.
  - `RetryFlowFile` (`Maximum Retries = 3`, `Penalize Retries = true`, `Retry Attribute = poc.retries`, `penaltyDuration = 3 sec`):
    - `retry` -> quay lại `InvokeHTTP` sau backoff.
    - `retries_exceeded` / `failure` -> `PutFile` (`/poc/dlq`, `Conflict Resolution Strategy = fail` + self-loop `failure`).

## Bằng chứng Thực nghiệm (Exact Event IDs)
1. **Malformed event (`400` -> `No Retry` -> DLQ):**
   - `eventId`: `a18c66e9-865a-40ee-a914-2e1b3847a907` (payload chứa trường cấm `{"forbidden": "extra"}`).
   - Kết quả: ghi vào `/poc/dlq/a18c66e9-865a-40ee-a914-2e1b3847a907-malformed.json`; **0** bản ghi trong SQLite receipts.
2. **Temporary destination outage -> Bounded retry + backoff -> Recovery:**
   - `eventId`: `d6d98bce-bc4a-4f6d-af8f-165c8a252e7d`.
   - Dừng `lifequest-anti-nifi-sink-1`, nạp event, chờ NiFi tiêu thụ inbox và retry/penalize trong lúc sink tắt (chưa vào DLQ), sau đó khởi động lại sink -> event tự động giao thành công (`201`) và xuất hiện trong SQLite receipts; **không** xuất hiện trong DLQ.
3. **Permanent failure -> Retries exhausted -> DLQ -> Controlled Replay (idempotent):**
   - `eventId`: `4d187321-e666-4677-b85d-3b3dd3f20b5a`.
   - Dừng sink đủ lâu để hết 3 lần retry -> ghi vào `/poc/dlq/4d187321-e666-4677-b85d-3b3dd3f20b5a-exhaust.json`; **0** bản ghi trong receipts.
   - Khôi phục sink và replay file từ DLQ vào `/poc/inbox` **2 lần** (`-replay1.json`, `-replay2.json`) -> lần 1 `201 delivered`, lần 2 `200 duplicate`, tổng cộng duy nhất **1** receipt trong SQLite.

## Lưu ý Production (`INT-01E`)
- `InvokeHTTP` xếp HTTP `429 Too Many Requests` vào nhóm `No Retry`; khi triển khai `INT-01E` cần tách route `429` (qua `RouteOnAttribute` dựa trên `invokehttp.status.code`) về nhánh retry có backoff thay vì DLQ trực tiếp.
- Mô hình đã chứng minh **at-least-once transport + idempotent side effect** (không tuyên bố exactly-once distributed delivery).
