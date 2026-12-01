# INT-00R.3 — QA độc lập cho NiFi

Trạng thái cấu hình là STATIC_VALIDATED, runtime chưa xác minh. Có hai service riêng là NiFi và synthetic sink, không dùng Web, Backend hoặc PostgreSQL LifeQuest. Compose project \`lifequest-codex-nifi\`, cổng localhost 45780, network internal, các volume riêng theo project. NiFi 2.13.0 được ghim theo OCI index digest; heap 512 MiB khởi tạo, tối đa 1 GiB, container giới hạn 2 GiB. Dự kiến non-heap, native memory và page cache thêm 0,5–1 GiB, sink dưới 128 MiB. Đây là ước tính, chưa đo thực tế. Đề xuất tối thiểu 4 GiB RAM Windows khả dụng, thêm dung lượng filesystem, chỉ khởi động khi owner cấp slot độc quyền.

Trong PowerShell tại \`infra/nifi-poc\`, sao chép \`.env.example\` sang \`.env\`, thay cả ba giá trị bằng chuỗi ngẫu nhiên riêng, password NiFi ít nhất 12 ký tự, token sink ít nhất 32 ký tự. Giữ file local. Kiểm tra cổng và tài nguyên trước, sau khi slot được duyệt.

\`\`\`powershell
Get-CimInstance Win32_OperatingSystem | Select-Object TotalVisibleMemorySize,FreePhysicalMemory
Get-NetTCPConnection -State Listen -LocalPort (45780..45799) -ErrorAction SilentlyContinue
docker ps --format '{{.Names}} {{.Status}}'
docker compose --env-file .env -f compose.yml config --quiet
docker compose --env-file .env -f compose.yml up -d
docker stats --no-stream lifequest-codex-nifi-nifi-1 lifequest-codex-nifi-sink-1
\`\`\`

Chỉ tiếp tục khi các container Primary và Anti được owner xác nhận nằm trong kế hoạch tài nguyên đã duyệt. Kiểm tra log và UI \`https://localhost:45780/nifi\`, dùng chứng chỉ CA được tin cậy. Không tắt xác minh TLS. Chứng chỉ tự ký do image tạo cần được xác minh fingerprint ngoài băng trước khi đưa vào trust store. Kiểm tra owner/quyền ghi của các volume inbox, DLQ và repository trong lần chạy QA đầu tiên.

Dừng thử nghiệm nếu host cạn RAM, paging tăng mạnh, container OOM, health không ổn định hoặc ảnh hưởng công việc khác. Dừng riêng project bằng:

\`\`\`powershell
docker compose --env-file .env -f compose.yml stop
\`\`\`

Không dùng down -v. Đối chiếu owner mounts và logs đã redacted. Quy trình import và test xem [flow guide](INT00R3_FLOW_IMPORT_GUIDE.md). Chưa khẳng định cấu hình khởi động thành công.
