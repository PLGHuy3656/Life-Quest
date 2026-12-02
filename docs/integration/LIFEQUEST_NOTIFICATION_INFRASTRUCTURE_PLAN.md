# LifeQuest Notification V2 — Kế hoạch hạ tầng

Đề xuất project Compose **riêng** cho ứng viên. NiFi Standard 2.13.0 pin bằng OCI digest trong [pipeline design](LIFEQUEST_NIFI_PIPELINE_DESIGN.md). Backend giữ Node/Prisma và Postgres 18 theo integration hiện tại; khi triển khai thử, pin digest build được duyệt của cả Backend và PostgreSQL. Không mount lại volume DB demo. DB/Redis chỉ trên internal network. Không publish cổng NiFi admin; nếu cần quản trị local dùng đường SSH/VPN hoặc proxy auth do Platform dựng.

| Service hoặc lưu trữ | Đề xuất |
| --- | --- |
| Database | Postgres private, volume mới theo Compose project, pg_isready và migration job độc lập có allowlist target. Backend role giữ quyền phù hợp, NiFi không có kết nối DB. |
| NiFi | Tách ingress relay↔NiFi và TLS endpoint quản trị. Dùng persistent flow/config, state, FlowFile, content và provenance repositories, mount theo NiFi config thực tế. Kiểm quyền RAM/disk ở người dùng chạy container. |
| Backend/relay | Private API nội bộ mTLS hoặc credential service có audience và scope riêng, rate limit, request size và body validate. Public API không expose internal routes. Health, readiness và relay lag metric. |
| Push gateway | Mặc định disabled. Chỉ bật egress từ Backend tới FCM theo phê duyệt. Secret riêng APNs/FCM, redacted logs, rotation và incident runbook. |
| Redis | Tùy chọn sau khi có nhiều Socket.IO instance và số liệu. Chọn adapter tương thích policy recovery; REST vẫn phục hồi. Chưa cần cho một instance. |

**Sizing thử nghiệm**, cần đo và duyệt: NiFi một node 2 vCPU, 4 GiB container (heap 2 GiB), 10 GiB disk riêng để thử; queue PG tối đa đề xuất 1.000 FlowFile hoặc 64 MiB và backpressure upstream. Tách heap, native và disk; giảm retention provenance và không lưu payload nhạy cảm. Backend/relay bắt đầu 1–2 vCPU, DB theo footprint đang đo. Load thử burst, retry storm và disk usage để chốt trước cutover.

Startup: DB health, migration job được phê duyệt, Backend ready, NiFi healthy và flow validate, relay shadow, bật từng event type. Check API health, NiFi internal HTTPS ready và backlog đang xử lý. Alert normalized theo queue age/depth, outbox pending, attempt count, DLQ và auth errors, không log user/token. Backup volume mẫu riêng, kiểm phục hồi queue qua restart; outbox giữ các event chưa terminal.

Rollback: tắt dispatch theo loại, giữ dữ liệu Notification và pending outbox, rollback flow version pin có tương thích schema. Bật producer cũ theo cờ sau khi partition rõ các event đã chuyển; chạy reconciliation trước replay. Cổng duyệt yêu cầu diff Compose/schema, proof isolated backup/restore và DB runtime tests. Không thay Compose hoặc kéo/chạy NiFi trong checkpoint này. [Apache NiFi User Guide](https://nifi.apache.org/nifi-docs/user-guide.html).
