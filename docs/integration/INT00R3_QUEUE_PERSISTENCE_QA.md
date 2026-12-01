# INT-00R.3 — Queue Persistence (RUNTIME_VERIFIED)

- **Trạng thái:** **`PASS — RUNTIME_VERIFIED`** trên Apache NiFi `2.13.0` (`lifequest-anti-nifi`) với 6 persistent repository volumes (`nifi_conf`, `nifi_flowfile`, `nifi_content`, `nifi_provenance`, `nifi_database`, `nifi_state`).
- **Phương pháp xác minh:** đối chiếu **chính xác `eventId` và tên file FlowFile** qua NiFi Queue Listing API (`/flowfile-queues/{connId}/listing-requests`) trước/sau sự kiện dừng, và xác nhận giao hàng thực tế tới SQLite receipts sau khi resume (không chỉ dựa trên queue count).

## Kết quả Thực nghiệm
1. **Container Restart (`docker restart lifequest-anti-nifi-nifi-1`):**
   - `eventId`: `e33f7d6f-7f77-433d-a311-c5dfc61b119b` (`e33f7d6f-7f77-433d-a311-c5dfc61b119b-restart.json`).
   - Dừng `InvokeHTTP`, để `GetFile` nạp vào queue `GetFile -> InvokeHTTP`, dừng toàn bộ Process Group, xác nhận file có mặt trong queue listing -> `docker restart` -> chờ HTTPS ready -> xác nhận đúng file vẫn còn nguyên trong queue -> chạy lại Process Group -> `eventId` xuất hiện trong SQLite receipts (`PASS`).
2. **Container Recreation với Volume được Bảo toàn (`docker compose up -d --force-recreate --no-deps nifi`):**
   - `eventId`: `c6714942-b715-4ce4-9702-abc919480392` (`c6714942-b715-4ce4-9702-abc919480392-recreate.json`).
   - Nạp vào queue với `InvokeHTTP` dừng, dừng toàn bộ Process Group, recreate container `lifequest-anti-nifi-nifi-1` giữ nguyên volumes -> chờ HTTPS ready -> xác nhận đúng file vẫn còn trong queue listing -> chạy lại Process Group -> `eventId` xuất hiện trong SQLite receipts (`PASS`).
