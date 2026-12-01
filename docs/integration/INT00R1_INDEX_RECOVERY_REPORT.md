# INT-00R1 — Khôi phục Git index

| Worktree | Nhánh và HEAD | Trước | Sau sửa index, trước khi ghi báo cáo |
| --- | --- | --- | --- |
| `D:/Development/LifeQuest_Repo` | `develop` · `e1df29bd10c362074b4b8725c807cf2ad3d4b7ec` | 0 staged, 11 unstaged, 10.195 untracked | Không thao tác vào index hoặc nguồn của worktree này |
| `D:/Development/LifeQuest_Integration` | `integration/full-stack-sync` · `73f947ed7988f70852d00483750554ef979e64a9` | 79 staged, 24 unstaged, 5 ở cả hai lớp, 331 untracked | 78 staged, 22 unstaged, 3 ở cả hai lớp, 331 untracked |

Hai worktree dùng chung `D:/Development/LifeQuest_Repo/.git`. Stash `25df6d47b375f2f3745f4d59c745c1a95711aa20` mang tên `int01a-pre-sync-wip-int02e`. `git ls-files -u` rỗng dù nội dung stage 0 có dấu xung đột. Trước sửa, `git diff --cached --check` báo sáu dòng trên hai tệp và `git diff --check` đạt. So với INT-00R, số đường dẫn khớp với bảy báo cáo mới.

## Đối chiếu từng hunk

| Tệp | HEAD | Index trước | Working tree và index sau | Nhánh API |
| --- | --- | --- | --- | --- |
| `front-end/src/components/shell/DesktopHeader.tsx` | `627a9939b3fa983ca46f941bcc019bdf05ce2697` | `d0af8037a84756646fe7ec2f83b9614b9928cca5` | `627a9939b3fa983ca46f941bcc019bdf05ce2697` | `20cb44728aff5ed5913cfbe15c938c328c2c6c7c` |
| `front-end/src/features/work/TaskDetailPage.tsx` | `492828d9107e75c554b3f65501c16dd0f8f85fb6` | `4fe7e9065ff25e58fcc657a171b4dfa8b517cf9f` | `5dc64698304db10431088b4ca5e4f7fa8e29bb69` | `cb79f160918e36bf7d7e50df76aeef4e788032eb` |

- DesktopHeader. Hunk import và helper thêm một chuông riêng từ stash. Hunk JSX ở dòng 217/230/235 của index đặt nút đó đối lập với liên kết cấp độ FE-19E. Working tree giữ liên kết cấp độ và `NotificationBellDropdown`. Dropdown hiện dùng `useNotificationsData`, số chưa đọc và trạng thái khách, nên nút thứ hai trùng chức năng. Blob đã chọn trùng HEAD và đường dẫn rời danh sách staged.
- TaskDetailPage. Hunk dòng 19/21/23 của index tách `Share2` và `SkipForward` thành hai phía. Working tree giữ cả hai import và các chỗ dùng, đồng thời giữ toàn bộ thay đổi tích hợp execution, lịch và phản hồi thưởng. Diff index → working tree chỉ bỏ ba dòng marker. Chưa đưa code upload/focus mới của nhánh API vào hai tệp.

## Sao lưu và xác nhận

Thư mục [bản sao trước sửa](D:/Development/LifeQuest_Backups/INT00R1-index-20261130-154836-42630c32) chứa raw index, danh sách entry, status, HEAD, hai patch binary/full-index trước sửa và bản sao nguyên byte của hai tệp. Hai patch sau sửa cũng được lưu để đối chiếu. SHA-256 của raw index trước là `7DDF6F023C2CA3D635B31C14FA5595B37C87476B475702A30BF8F8F8FB6CEF1A`. Sau sửa là `2BB5C4C7D2E94D96437964DA76B6BDE52F503EE407AA9A3A1740C9388BABB80C`.

Sau khi kiểm tra lại SHA-256 và blob, đã chạy `git add --` với đúng hai đường dẫn. Các entry ngoài hai đường dẫn khớp bản sao, hai tệp working tree khớp SHA-256, cả hai lệnh `git diff --check` và `git diff --cached --check` trả 0, các tệp staged không còn marker khi quét lại.

Danh sách và diff staged còn chứa 10 tệp sinh tự động dưới `backend/build/src`, lockfile/dependency, migration và thay đổi nhiều module ngoài phạm vi hai hunk. `backend/.env.example` chỉ thêm CORS localhost và timezone. Tệp môi trường cục bộ nằm ngoài diff, và lần rà soát này chưa chứng nhận toàn bộ nội dung staged không có bí mật. Giữ các thay đổi này để nhóm xét riêng trước khi chuẩn bị commit. Ba tệp còn khác cả hai lớp gồm `PlayerStatsRail.tsx`, `DashboardSheets.tsx` và `HabitsPage.tsx`.

Quét bổ sung các dòng staged thêm vào theo mẫu private key và tiền tố token phổ biến không có kết quả. Đây là phép quét giới hạn. Kiểm tra lại primary vẫn thấy 11 unstaged và 10.195 untracked. Working tree nguồn của integration giữ nguyên theo hash hai tệp và phạm vi thao tác Git.
