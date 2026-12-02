# MERGE-01C — Publication và xác minh đồng bộ

[PR #31](https://github.com/PLGHuy3656/Life-Quest/pull/31) đã dùng normal merge. Develop `36117e8a570e2b142d8fd5abbb4df89be3b4ac8b` có cha `e1df29bd10c362074b4b8725c807cf2ad3d4b7ec` và `90f8cc9432687d91b8fac1e1be60e7f704aacd02`. File list của PR khớp đúng 154 path đã review. GitHub không có Actions workflow, required checks, branch-protection review hay webhook ở repo trong kiểm tra trước merge. Owner xác nhận không có DB staging/production dùng chung, trạng thái NOT_APPLICABLE. Không deploy khi push, tạo PR hoặc merge.

Integration local HEAD `6c80b532a48311a1c8bf40ad4d7782dbcd64bba3` có cây commit trùng develop mới và giữ hai cha `73f947ed7988f70852d00483750554ef979e64a9` và develop. So sánh các path merge ghi 135 worktree đã trùng, 8 path còn ở base hoặc chưa có, 11 chồng nhau khớp WIP đã dùng để hòa giải. Chỉ ghi 19 path worktree và cập nhật index đúng phạm vi đã merge. Chín phiên bản staged trung gian được giữ trong snapshot. 11 staged và 12 unstaged ngoài phạm vi còn nguyên ngay sau sync. Các tệp untracked ngoài phạm vi được so byte bằng SHA-256. Repo gốc vẫn ở e1df29b và stash không được áp dụng.

Snapshot đã xác minh SHA-256 cho 382 mục, gồm 371 tệp untracked. Snapshot nằm tại `D:/Development/LifeQuest_Backups/MERGE01C_20261130`. Không hard reset hoặc nhập contributor ancestry ngoài scope.

Primary Web/API và pgAdmin đã verify. Dùng lại volume UAT, dữ liệu tổng hợp giữ nguyên và không áp dụng Prisma vào volume persistent. pgAdmin dùng login riêng và role read-only đã kiểm DB identity. Demo giữ volume và 11 migrations. Old UAT và preview dừng sau khi giữ cấu hình và bằng chứng. Xem [runtime](LIFEQUEST_CURRENT_RUNTIME_STATUS.md), [UAT-01 chính thức](MERGE01C_OFFICIAL_UAT01.md) và [DB policy](MERGE01C_LOCAL_DATABASE_POLICY.md).

## Regression sau sync

Nguồn test là snapshot từ đúng Primary HEAD `6c80b532`. Dùng checkout shadow để Playwright mocked không ghi đè ảnh đang có trong worktree. Browser live và Backend test chỉ kết nối disposable PostgreSQL qua proof nonce. Primary UAT và demo không được dùng làm regression DB.

| Kiểm tra | Kết quả cuối |
| --- | --- |
| Backend lint, generate, validate và build | Đạt, Babel compile 135 tệp |
| Backend integration | 22/22, exit 0 |
| Frontend typecheck, lint và production build | Đạt |
| Vitest | 166/166, 36 tệp, exit 0 |
| Playwright live | 20/20, exit 0, 46 ảnh |
| Playwright mocked | 47/47, exit 0 |
| QA isolation và Fox Gate I | 5/5 kiểm tra từ chối đích sai và 32/32 SHA-256 |
| PostgreSQL QA | Prisma 13/13, validate/status đạt, schema drift 0 |
| Runtime Primary | API health, hai account browser, pgAdmin web login và DB read-only identity đạt |
| Official manual UAT | Chờ Owner |

Lượt live đầu gặp timeout ở bước proof proxy khi khởi động. Lượt riêng đạt 20/20. Lượt mocked đầu dùng bundle build với NODE_ENV=test và rơi vào nhánh hybrid. Build đúng production rồi chạy lại đạt 47/47. Không sửa source hay assertion vì lỗi harness. Probe backfill Habit vẫn ghi nhận vấn đề reward đã biết. PostgreSQL QA đã dừng. Chi tiết trong `regression-browser`, `regression-live-final` và `qa-mock-final.log` của snapshot MERGE-01C.

Kết luận **MERGED_AND_SYNCHRONIZED**, runtime Primary **RUNNING**, UAT thủ công **PENDING**. Hai phiên UAT cũ và preview đóng an toàn, demo giữ nguyên.
