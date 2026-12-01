# INT-00R.3 — Kết quả Kiểm thử Tĩnh & Runtime (PASS — FULLY VERIFIED)

- **Branch:** `integration/notification-infra` (kế thừa commit `5ee2136efed8970f059c5e81b160e6d15f79e68e` của Codex; giữ nguyên `integration/social-media` tại `4f9f4518f94969d7e368cf3052565c1a5e7ed131`).
- **Baseline 15 canonical migrations:** không thay đổi (`0` chỉnh sửa `schema.prisma` hoặc `migrations`).

## 1. Kiểm thử Tĩnh & Unit Test (`verify_static.py`)
- `docker compose --env-file .env -f compose.yml config --quiet`: **PASS**
- `flow.json` shape (4 processors, 6 connections, bundle `2.13.0`, `#{poc.authorization}`): **PASS**
- `test_sink.py` (4/4 unit tests — envelope validation, extra field rejection, loopback 401/201/200-duplicate/400/409): **4 / 4 PASS**

## 2. Kiểm thử Runtime Tự động 13 Kịch bản (`verify_runtime.py` trên Apache NiFi `2.13.0`)
- **HTTPS + TLS CA verification** (cert `ALIAS=generated`, SHA-256 `3E:1A:1E:89:D1:D8:97:27:01:50:E8:D9:A5:3F:71:E5:5B:8B:26:15:34:DF:86:5B:C2:14:DD:D8:B8:B5:D1:FD`) + Single-User Auth: **PASS**
- **Flow Import (`POST /process-groups/{rootId}/process-groups/upload`):** **`201 Created`**, **4/4 processors `VALID`**, export round-trip **0 rò rỉ `POC_TOKEN`** (`secretFreeFlowExport: true`).
- **Các lỗi thực nghiệm trong draft flow gốc đã được sửa dựa trên log NiFi 2.13.0:**
  1. Bổ sung `labelIndex: 0` và `zIndex: 0` cho 6 `VersionedConnection` (sửa `NullPointerException: VersionedConnection.getLabelIndex() is null`).
  2. Khai báo `propertyDescriptors.Authorization` với `sensitive: true, dynamic: true` trên `InvokeHTTP` để khớp tham số nhạy cảm `#{poc.authorization}`.
  3. Dùng tên thuộc tính chính xác của NiFi 2.13.0 `Connection Timeout: 3 secs` + `Socket Read Timeout: 5 secs`, và điều chỉnh `penaltyDuration: 3 sec` trên `InvokeHTTP` & `RetryFlowFile`.
  4. Tách network `admin` (bridge cho `127.0.0.1:45780:8443`) + `poc` (`internal: true` cho `nifi <-> sink`) và thêm `init-perms` (`chown 1000:1000 /poc/inbox /poc/dlq`).
- **Kết quả 13 kịch bản:** **13 / 13 PASS** (6 unique event IDs đã nộp -> 5 event hợp lệ được giao đúng 1 lần vào SQLite receipts, 1 event malformed bị từ chối `400` vào DLQ, 1 event outage-exhausted vào DLQ rồi replay idempotent thành công, 3/3 probe trái phép trả `401`, restart & `--force-recreate` giữ nguyên chính xác `eventId` trong queue).
- **Hậu kiểm môi trường:** `docker compose stop` dừng sạch `lifequest-anti-nifi`, bảo toàn 9 volumes QA, Primary và Codex hoàn toàn không bị tác động.
