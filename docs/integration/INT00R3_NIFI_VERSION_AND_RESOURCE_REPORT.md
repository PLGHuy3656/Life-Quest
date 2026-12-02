# INT-00R.3 — NiFi và tài nguyên (RUNTIME_VERIFIED)

- **Apache NiFi Version:** `2.13.0` (`rel/nifi-2.13.0`, pinned digest `apache/nifi:2.13.0@sha256:bc4f695c6ae29c51b68062a16463fb4f6c93ccac8609e774d5097af0be034672`)
- **Java Runtime (verified inside container):** `OpenJDK 21.0.13.1+5-LTS` (64-Bit Server VM)
- **Container User & Permissions:** `uid=1000(nifi) gid=1000(nifi)`; toàn bộ 6 thư mục repository (`conf`, `flowfile_repository`, `content_repository`, `provenance_repository`, `database_repository`, `state`) cùng `/poc/inbox` và `/poc/dlq` (khởi tạo quyền bởi `init-perms`) thuộc `nifi:nifi` và ghi đọc ổn định.

## Đo lường Tài nguyên Thực tế (Antigravity Isolated QA — `lifequest-anti-nifi`)

- **Host Windows Total RAM:** `13.81 GiB`
- **Docker Desktop Linux VM Limit:** `6.674 GiB` (`7,166,054,400` bytes), `16` vCPU
- **Host Free RAM:** trước khi khởi động `0.79–2.25 GiB`, sau khởi động NiFi `1.50 GiB`, sau khi dừng `1.93 GiB` (không xảy ra OOM hay paging spike).
- **NiFi Container (`mem_limit: 2g`, `NIFI_JVM_HEAP_INIT=512m`, `NIFI_JVM_HEAP_MAX=1g`):**
  - Startup memory: **`987.2 MiB / 2 GiB`** (`48.20%`, sẵn sàng HTTPS sau ~54s)
  - Idle memory (trước import): **`1.083 GiB / 2 GiB`** (`54.15%`)
  - Active processing memory: **`1.085–1.087 GiB / 2 GiB`** (`54.27%–54.35%`)
  - Peak observed memory: **`1113.1 MiB`** (`1.087 GiB` — còn dư ~`935 MiB` dưới giới hạn `2 GiB`)
  - Sau restart: **`1.074 GiB / 2 GiB`** (`53.71%`); sau `--force-recreate`: **`984.7 MiB / 2 GiB`** (`48.08%`)
- **Synthetic Sink (`python:3.12-alpine`, `mem_limit: 128m`):** **`10.76–13.76 MiB / 128 MiB`** (`8.41%–10.75%`)
- **Persistent Repository Disk Usage (sau toàn bộ 13 kịch bản QA):** tổng ~`8.7 MiB`
  - `content_repository`: `8.1M` · `provenance_repository`: `296K` · `conf`: `212K` · `database_repository`: `88K` · `flowfile_repository`: `36K` · `state`: `20K` · `/poc/dlq`: `12K` · `/poc/inbox`: `4.0K`

## Đánh giá Headroom Thực tế
Việc chuyển quyền sở hữu NiFi sang Antigravity không tự thay đổi nhu cầu JVM (`~1.0–1.1 GiB` RSS khi `Xmx=1g`), nhưng với cấu hình tối giản chỉ gồm `nifi` + `sink` (không chạy đồng thời Full LifeQuest Web/Backend/Postgres/pgAdmin), Docker VM `6.67 GiB` có đủ headroom thực tế để chạy toàn bộ chu trình import, delivery, retry/DLQ, restart và container recreation mà không ảnh hưởng Primary hay Codex.
