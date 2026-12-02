# INT-00R.3 — Shared File Change Manifest

- **Shared files untouched:** `backend/prisma/schema.prisma`, toàn bộ 15 canonical migrations, `package.json`/`package-lock.json`, `eventBus.js`, `eventTypes.js`, auth middleware, route registration, Frontend, Primary Compose, và `docker-compose.codex-qa.yml` đều **không bị chỉnh sửa**.
- **Scope thay đổi trong `integration/notification-infra`:**
  - `infra/nifi-poc/`: `compose.yml` (project `lifequest-anti-nifi`, `admin` + `poc` networks, `init-perms`), `flow.json` (runtime-verified NiFi 2.13.0 flow), `sink.py` (thêm `GET /synthetic/receipts` authenticated), `verify_restart.py` (cập nhật project/container mặc định), `verify_runtime.py` (mới — tự động kiểm 13 kịch bản + đo RAM/disk), `.gitignore` (bỏ qua `.env`, `*.pem`, `*.crt`, `*.key`, `qa-evidence.json`).
  - `docs/integration/`: cập nhật các báo cáo `INT00R3_*.md` với bằng chứng runtime thực tế và bổ sung `INT01F_FRIENDS_MEDIA_CODEX_HANDOFF.md` (read-only contract handoff cho Codex `INT-01J`).
- **Tài liệu / nhánh được bảo toàn:** `integration/social-media` giữ nguyên tại `4f9f4518f94969d7e368cf3052565c1a5e7ed131`.
