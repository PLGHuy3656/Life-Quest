# MERGE-01 — Chuẩn bị ứng viên

Ứng viên độc lập tại `D:/Development/LifeQuest_Merge01`, nhánh `integration/merge01-auth-profile-friends-notifications`, từ `develop@e1df29bd10c362074b4b8725c807cf2ad3d4b7ec`. Kho Git riêng tránh ghi metadata vào repo tham chiếu. Workspace integration gốc giữ HEAD `73f947ed7988f70852d00483750554ef979e64a9`. Preflight có 78 staged, 30 unstaged, 5 trùng giữa hai lớp và 371 untracked. Repo gốc ở develop.

Owner duyệt giữ các phụ thuộc đã xác minh ở INT-01B.1, gồm Feed văn bản live, Task/Habit/Quest/Calendar, đồng bộ XP/Coin và job Streak/Duo/Challenge. Media, Socket, AI và Notification V2 tiếp tục ngoài phạm vi. Bản ứng dụng kiểm thử là e83bf2b1db69fc0cd6254e85e557a2adf2e77a87. Các thay đổi được lấy từ bản phục hồi đã đối chiếu byte và qua allowlist theo tệp. Giữ endpoint Quest-scoped vốn có trong develop và định danh Quest từ path. Dùng nguồn EventBus, API và UI đã kiểm trước đó. Không nhập cả contributor branch.

QA dùng Compose project `lifequest-merge01-qa`, mạng riêng, PostgreSQL 18.7 trong tmpfs, cổng loopback cấp riêng. Backend và Vite QA cũng bind loopback. Demo được đọc Docker metadata và lịch sử Prisma qua transaction chỉ đọc. Không dùng dữ liệu demo cho QA.

Báo cáo dữ liệu, regression, UI và proposal nằm cùng thư mục. Ghi nhận publication tại [PR proposal](MERGE01_PR_PROPOSAL.md). Bản phục hồi tại `D:/Development/LifeQuest_Backups/MERGE01_20261130`.

Bản phục hồi Git đã diễn tập trên một worktree detached của kho ứng viên, dùng đúng HEAD trước checkpoint. Sau khi áp dụng patch index/working tree và chép tệp đã phân loại, hai patch binary, toàn bộ index và 153 tệp untracked trùng byte. Manifest snapshot MERGE-01 xác minh 166 mục. Snapshot INT-01B.1 xác minh lại 59 mục và 4 tệp ứng viên. Trạng thái, nhánh Git và patch gốc được đối chiếu riêng với preflight. Ref nội bộ tạo capture của ứng dụng Codex biến động độc lập. Refs làm việc và remote-tracking của dự án giữ nguyên.
