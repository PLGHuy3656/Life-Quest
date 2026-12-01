# INT-00R.3 — Audit contributor Notification

`1083a09602762aafc2764ae51eb1660c23a0937f`, VKhamNguyen, có EventBus, 14 event constants, listener, jobs Streak/Duo/Challenge, preference, repository dedupe, node-cron và script kiểm thử. Diff từ merge-base chạm 23 tệp, gồm bootstrap, Auth, Friends, Social và dependencies. Baseline MERGE-02 đã có các phần EventBus/V1 được reconcile, cùng Heart lost riêng. Bảng commit và quyết định ancestry xem [report](INT00R3_CONTRIBUTOR_ANCESTRY_REPORT.md).

Notification V1 xác thực API, lưu PostgreSQL và hỗ trợ read/unread. Device registration tồn tại, chưa là bằng chứng giao push. Dedupe dùng advisory lock khi caller truyền dedupeSince. Các listener bất đồng bộ bắt lỗi và ghi log, chưa có durable queue. Không tìm thấy outbox transaction hoặc NiFi running trong baseline. Không có thay đổi application hoặc migration trong audit này.
