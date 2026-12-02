# MERGE-01 — Lịch sử contributor

Remote được đọc bằng `git ls-remote --heads origin`. Các head ứng với [ledger](LIFEQUEST_CONTRIBUTOR_COMMIT_LEDGER.md), giữ cả SHA đầy đủ và author gốc. Graph trước chuẩn bị nằm tại `MERGE01_20261130/graph-before.txt`.

| Ref | Merge-base với develop | Xử lý |
| --- | --- | --- |
| api_fe_be@5e21e2a | e1df29bd10c362074b4b8725c807cf2ad3d4b7ec | Port ba API Friends và ownership. Giữ source original. Toàn nhánh còn schema, Media/Proof, Focus và UI ngoài scope. |
| be_api_social@632a034 | 4975c85e7da6d32630f6e34c19ce0bcbf4585e2e | Hoãn ancestry. Commit 9f29c56 bỏ 25/11, commit 632a034 thêm Quest-scoped route. Ứng viên giữ contract Quest-scoped đã có trong develop, đồng bộ với execution service hiện tại. |
| feature/mobile-ui@6f06cd6 | 4975c85e7da6d32630f6e34c19ce0bcbf4585e2e | Hoãn chín commit điều hướng/giao diện mới của LGH206. |
| fix/FE@ed0ce02 | ed0ce0233c156608252303951d377cb70666075d | Đã reachable từ develop. |
| feature/tv4-frontend@2522672 | 2522672f4d394475c4d04e383e64e2d6b7060804 | Đã reachable từ develop. |

`d21f7b11b6048e1c059c845c1d410f1871fd090b` và `5e21e2aca4227abe97d5e1e0d91f4d23cb8ad6c6` của Huynh Van Kha là nguồn bản port Friends, đối chiếu theo bốn tệp backend Friends và client/adapter UI. Các source commit này vẫn giữ trên ref gốc. Dữ liệu `git log --cherry-mark` không ghi nhận patch-equivalent đầy đủ cho hai commit ở phía develop. Bản port không đưa chúng vào ancestry. Graph và kiểm ancestry cuối nằm trong snapshot MERGE-01.

Khi slice contributor đầy đủ đã qua cổng tính năng, quyền truy cập và migration, dùng merge commit thường và xác minh reachability từng SHA gốc. Các chức năng giữ/đổi của UI được ghi tại [UI reconciliation](MERGE01_UI_RECONCILIATION.md).

Đường dẫn nội bộ của báo cáo, policy và kiến trúc được giữ trong kho ứng viên để review cùng develop diff. Báo cáo source không dùng bằng chứng runtime của riêng Social/Mobile.
