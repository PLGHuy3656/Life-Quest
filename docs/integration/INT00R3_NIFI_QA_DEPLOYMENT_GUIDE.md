# INT-00R.3 — QA độc lập cho NiFi (RUNTIME_VERIFIED)

- **Trạng thái:** **`RUNTIME_VERIFIED`** trên Apache NiFi `2.13.0` (`apache/nifi:2.13.0@sha256:bc4f695c6ae29c51b68062a16463fb4f6c93ccac8609e774d5097af0be034672`).
- **Compose project:** `lifequest-anti-nifi` (`infra/nifi-poc/compose.yml`), gồm `init-perms` (one-shot `chown 1000:1000 /poc/inbox /poc/dlq`), `nifi` (`127.0.0.1:45780:8443`, `mem_limit: 2g`, heap `512m–1g`, mạng `admin` + `poc`), và `sink` (`python:3.12-alpine`, `mem_limit: 128m`, chỉ mạng nội bộ `poc`, không publish cổng). Không chạy Web, Backend hay PostgreSQL LifeQuest.

## Quy trình Chạy & Xác minh Tự động (PowerShell tại `infra/nifi-poc`)

1. Tạo `.env` local (gitignored) từ `.env.example` với mật khẩu NiFi >= 12 ký tự và `POC_TOKEN` >= 32 ký tự.
2. Kiểm tra cổng `45780..45799`, RAM host và Compose config:
```powershell
Get-CimInstance Win32_OperatingSystem | Select-Object TotalVisibleMemorySize,FreePhysicalMemory
Get-NetTCPConnection -State Listen -LocalPort (45780..45799) -ErrorAction SilentlyContinue
docker compose --env-file .env -f compose.yml config --quiet
docker compose --env-file .env -f compose.yml up -d
```
3. Trích xuất chứng chỉ CA cục bộ từ `truststore.p12` (gitignored, không tắt TLS verification) và đối chiếu SHA-256 fingerprint, sau đó chạy toàn bộ 13 kịch bản runtime:
```powershell
python verify_static.py
python verify_runtime.py --poc-dir .
```
4. Dừng sạch container QA sau khi hoàn tất (giữ nguyên 9 volumes QA, không dùng `down -v`):
```powershell
docker compose --env-file .env -f compose.yml stop
```
