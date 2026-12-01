# LifeQuest — Chính sách tích hợp dần

Đích tích hợp là `origin/develop`, đích phát hành ổn định là `origin/main`. Giữ repo tham chiếu chỉ đọc trong checkpoint. Mỗi ứng viên dùng một slice có contract, kiểm thử, owner và rollback. Kiểm tra phiên bản source/target và merge-base trước mỗi quyết định. Lưu diff từng tệp khi có triển khai cạnh tranh. Giữ lịch sử bằng merge commit chuẩn khi đã duyệt đưa tổ tiên của contributor vào nhánh chung. Ưu tiên so sánh hành vi và UI theo cùng fixture. UI Baseline v1.0 là tham chiếu, các tính năng có ích từ contributor được đưa vào bản review với bằng chứng.

- Giữ SHA và author gốc trong ledger. Bản port thủ công có `Source-Commit`, đường dẫn/hunk, lý do và regression. Bản port chưa làm commit gốc reachable.
- Khi duyệt merge đầy đủ, xác minh `git merge-base --is-ancestor <original> <candidate>` và kiểm tính năng còn hoạt động. Người phụ trách review từng hunk ở schema, authorization, HTTP client, event, router và CSS.
- Shared history được giữ nguyên. Cherry-pick là ngoại lệ cần owner duyệt và truy vết. Dùng merge revert hoặc rollback qua feature flag sau phát hành nếu cần, tránh thao tác phá hủy dữ liệu.
- Claims runtime, git publication và mã nguồn được ghi riêng. `LOCAL_ONLY` là trạng thái hiện tại. PR chỉ mở sau xác nhận Owner và cổng kỹ thuật.

## WHAT LIFEQUEST HAS NOW — HIỆN TẠI LIFEQUEST ĐÃ CÓ GÌ

[Xem trạng thái tích lũy](LIFEQUEST_CURRENT_SYSTEM_STATUS.md).

## Roadmap phụ thuộc MERGE-01

**INT-00R.2 đang mở**

- **2a — Friends Backend Integration.** Có bằng chứng ba API và ownership đã xác minh.
- **2b — Migration, Database Upgrade and Restore Validation.** Dùng một bộ kết quả duy nhất tại MERGE-01. Phần fresh, main 10, demo-compatible 11 và candidate 13 đã chạy tổng hợp. Đã thử khôi phục failed-history 26/11 khớp catalog và giữ dữ liệu tổng hợp. Việc áp dụng cần DB owner duyệt.
- **2c — Media Storage and Authorization.** Chốt storage private, audience và restore binary.
- **2d — Messenger and Socket.IO Security.** Kiểm membership, room, revocation, reconnect.
- **2e — Duo Proof and Memories.** Sau Media, kiểm policy, lưu trữ và quyền đọc.
- **2f — AI Studio and Reward Integrity.** Tách quyền quyết định reward, xác minh ledger.
- **2g — Final Contributor Synchronization and Git History Verification.** Duyệt diff, merge commit thường, xác minh từng SHA nguồn và regression.

**INT-00R.3 đang mở**

Thực hiện sau MERGE-01 hoặc hạ tầng riêng sau khi Owner duyệt. Production Notification V2 vẫn thuộc INT-01E.1–5.

- **3a — Technology and Architecture Verification.** [Apache NiFi 2.13.0](https://nifi.apache.org/download/) và [Java 21](https://nifi.apache.org/nifi-docs/administration-guide.html#system-requirements) đã đối chiếu tài liệu, còn kiểm processor/controller service trên image đã pin và tương thích môi trường thực.
- **3b — Isolated Apache NiFi Docker Infrastructure.** Tách project/network/volume, secret, TLS, health và quan sát. Demo chưa có NiFi. Image NiFi 1.25.0 cục bộ thuộc ứng dụng khác, không là bằng chứng LifeQuest.
- **3c — Importable and Versioned NiFi Dataflow.** Flow/version, schema, parameter context và import smoke test.
- **3d — Queue Persistence, Retry, Restart and Failure Recovery.** Kiểm flowfile/content/provenance repositories, retry, replay, dedupe và restart.
- **3e — Outbox, Socket.IO and FCM Contract Readiness.** Xác minh hợp đồng và quyền, dùng dữ liệu test. Chưa gửi push thật hoặc thêm Prisma migrations.

Registry đã trả OCI index `sha256:bc4f695c6ae29c51b68062a16463fb4f6c93ccac8609e774d5097af0be034672` cho `apache/nifi:2.13.0`, có linux/amd64 và linux/arm64. Phiên MERGE-01 chỉ đọc metadata registry.

## INT-00R.2c — Ảnh riêng tư và cổng tiếp theo

Slice Avatar và proof Task/Habit đã vào Integration, giữ 13 migration. Đối chiếu runtime và điều kiện bàn giao trong [INT00R2C](INT00R2C_FULL_REGRESSION_RESULTS.md). INT-01D tiếp tục thống kê lịch sử, date-detail và Heart. INT-00R.2d–g, INT-00R.3, INT-01C, INT-01E trở đi, thưởng Habit lịch sử và Shop tiếp tục mở. INT-01N giữ nhiệm vụ dọn fixture và hạ tầng khi có phạm vi duyệt. MERGE-02 vẫn chờ review và quyết định riêng.


## INT-01C — Đã đưa vào Primary, chờ Manual UAT

`INT-01C` nối avatar riêng tư ở Friends và Composer, giao diện ảnh proof dùng chung, Task/Quest/Epic qua UI, và phần ảnh proof của Today ở Day View. Build Primary đang dùng image `lifequest-primary-backend:int01c` với 13 migration giữ nguyên. Không nhập ancestry của `api_fe_be`, `be_api_social`, `feat/duo-social-audio`, `feature/mobile-ui` hay `feature/ui-mobile-demo-apk`.

Manual UAT quyết định tính chấp nhận checkpoint. Sau đó roadmap trở lại INT-01D cho history Habit, streak, duyệt proof theo ngày và Heart. INT-01F, INT-01G, INT-01J, INT-00R.2d–g, INT-00R.3 và INT-01E giữ scope độc lập. Xem [bằng chứng INT-01C](INT01C_FULL_REGRESSION_RESULTS.md) và [hướng dẫn UAT](INT01C_MANUAL_UAT_GUIDE.md).
