# MERGE-01: Auth, Profile, Friends and Notification V1 integration

**PR_PREPARED dưới dạng đề xuất nội bộ.** Target `develop@e1df29bd10c362074b4b8725c807cf2ad3d4b7ec`. Chưa publish. Commit mã ứng dụng được kiểm thử e83bf2b1db69fc0cd6254e85e557a2adf2e77a87. Báo cáo và bằng chứng nằm ở commit tài liệu kế tiếp.

Phạm vi gồm Auth/session, Own Profile và peer summary, Friends và block/unblock, Notification Bell/Center V1 và môi trường QA fail-closed. Phụ thuộc đã được Owner duyệt gồm Productivity, Gamification, text Feed và các job đã kiểm ở INT-01B.1. [Tệp và phụ thuộc](MERGE01_FILE_AND_DEPENDENCY_INVENTORY.md) · [Giao diện](MERGE01_UI_RECONCILIATION.md).

Nguồn là integration INT-01B.1, develop và bản port Friends từ d21f7b1/5e21e2a của Huynh Van Kha. Social/Mobile được đối chiếu qua ref gốc. Ancestry contributor chưa merge được ghi riêng. [Lịch sử](MERGE01_CONTRIBUTOR_HISTORY_VERIFICATION.md).

Dùng lại delta SQL 26/11 phù hợp với lịch sử demo có 11 ID. Bằng chứng gồm fresh 13, main 10→13, demo-compatible 11→13 và dump/restore 11/13 với dữ liệu tổng hợp. Lịch sử develop 26/11 thất bại gặp P3009 nếu deploy trực tiếp. Trên QA đã chứng minh catalog khớp tiền tố 10 và chạy quy trình Prisma resolve --rolled-back rồi deploy đạt 13/13. DB owner cần xác nhận lineage đích và phê duyệt quy trình trước publication. [QA dữ liệu](MERGE01_DATABASE_UPGRADE_AND_RESTORE_QA.md) · [Regression và security](MERGE01_FULL_REGRESSION_RESULTS.md).

Hoãn Media, Messenger/Socket, Duo Proof, Memories, AI, Mobile và Notification V2. Giữ các issue Habit reward/Shop. Nếu cần rollback sau merge đã duyệt, revert phần ứng dụng theo commit đã review và dùng một kế hoạch DB forward riêng đã được DB owner phê duyệt. Giữ dữ liệu và lịch sử migration. Trước publication chỉ có ứng viên local. Không đổi demo hoặc mở PR.

**CANDIDATE_READY_WITH_CONDITIONS.** Ứng viên local đã qua toàn bộ regression và cổng migration trên dữ liệu tổng hợp của các lineage đã biết. Publication còn chờ DB owner xác nhận lịch sử từng DB đích, duyệt áp dụng nếu có migration failed, và project owner bật cổng publish. Chưa phê duyệt bản sao demo có dữ liệu thật. Full-stack release vẫn blocked.

## Actual publication MERGE-01C

[PR #31](https://github.com/PLGHuy3656/Life-Quest/pull/31) đã merge bằng commit `36117e8a570e2b142d8fd5abbb4df89be3b4ac8b`. Hai cha là `e1df29bd10c362074b4b8725c807cf2ad3d4b7ec` và `90f8cc9432687d91b8fac1e1be60e7f704aacd02`. Workspace chính ghi merge local `6c80b532a48311a1c8bf40ad4d7782dbcd64bba3`. Staging/production DB là NOT_APPLICABLE theo quyết định Owner. Official UAT sau merge vẫn chờ Owner thực hiện.
