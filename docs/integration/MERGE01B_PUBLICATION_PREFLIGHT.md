# MERGE-01B — Kiểm tra trước publication

> Bằng chứng lịch sử MERGE-01B. PR đã merge trong MERGE-01C. Theo quyết định Owner, DB staging/production là NOT_APPLICABLE. Dùng [UAT-01 chính thức](MERGE01C_OFFICIAL_UAT01.md) và [chính sách migration local](MERGE01C_LOCAL_DATABASE_POLICY.md) cho thao tác hiện hành.

Ứng viên tham chiếu tại `D:/Development/LifeQuest_Merge01` trên `integration/merge01-auth-profile-friends-notifications`. MERGE-01 HEAD được nghiệm thu là `0d4b8c9986fa00f31cfb147c70e0af8e92eb9a87`. Commit ứng dụng đã qua full regression là `e83bf2b1db69fc0cd6254e85e557a2adf2e77a87`. Diff giữa hai commit gồm đúng 27 tài liệu dưới `docs/integration`. Kết quả QA full được tái sử dụng cho ứng dụng gốc. Delta UAT-01 cho label Friends được kiểm riêng dưới đây và trong [hướng dẫn UAT](MERGE01_UAT01_MANUAL_TEST_GUIDE.md).

Ngày 30/11, GitHub `develop` và remote-tracking `origin/develop` cùng trỏ `e1df29bd10c362074b4b8725c807cf2ad3d4b7ec`. Merge base là chính SHA này. Ahead/behind của ứng viên gốc là 2/0. Repo candidate độc lập chưa có remote cấu hình và remote chưa có nhánh ứng viên. Tất cả 14 ref từ máy chủ trùng snapshot MERGE-01. Không có conflict từ develop hiện tại vì develop là tổ tiên. Nếu develop tiến, dừng publication, tạo candidate reconciliation riêng, review paths chồng, cập nhật ancestry và chạy lại QA theo phạm vi thay đổi. Chạy đầy đủ migration/regression nếu schema, môi trường, nơi cấu hình dùng chung hoặc source ứng dụng thay đổi ngoài delta nhỏ đã kiểm.

| Nhánh | Reachability và quyết định |
| --- | --- |
| develop, fix/FE, feature/tv4-frontend, fix/backend-pr-blockers | Đã reachable trong develop và candidate. |
| api_fe_be `5e21e2a` | Chưa reachable. Friends port từ `d21f7b1` và `5e21e2a` giữ tác giả Huynh Van Kha. Có 25 đường dẫn giao nhau với scope MERGE-01, gồm Friends, HTTP contract và router. |
| be_api_social `632a034` | Chưa reachable. Có 74 đường dẫn giao nhau với scope MERGE-01 theo diff hai nhánh, gồm migration 26/11, router, Social/Friends và UI. Con số là phạm vi review, không phải số Git conflict. |
| feature/mobile-ui `6f06cd6` | Chưa reachable. Không có đường dẫn giao với diff MERGE-01 trong kiểm theo merge base. Điều hướng và contract vẫn phải review trước merge. |
| Các ref contributor còn lại | SHA và trạng thái gốc giữ trong [ledger](LIFEQUEST_CONTRIBUTOR_COMMIT_LEDGER.md). |

Đã kiểm 154 tệp của candidate MERGE-01 gốc theo dấu hiệu bundle sinh, ảnh, dump, log, key và chữ ký credential phổ biến. Không thấy mục khớp. Checkout bắt đầu sạch, không staged hoặc unstaged. Đã verify bundle và các manifest 166, 88 và 2 mục. Checkout bảo vệ không được dùng để cập nhật, restore hoặc triển khai.

## Friends tab

Ở own Profile, nhánh live render `LiveFriendsPanel` với query Friends, incoming và search, dùng API mutations theo tài khoản. Nhánh demo dùng store preview. Label “xem trước cục bộ” trước đây hiển thị ở cả hai nhánh. Sửa một vị trí ở `ProfileBoundaryPage.tsx`, dùng nhãn “Đồng bộ với Trung tâm Bạn bè.” cho live và “Bản xem trước của Trung tâm Bạn bè.” cho demo. Giữ preview label cho các luồng còn dùng fixture như Habit Duel và chia sẻ, cùng Pending API ở attachment/Proof. Scope sửa là nội dung hiển thị, không chạm schema, dependency, route hoặc contract.

## Kết quả delta UAT

HEAD local mới `90f8cc9432687d91b8fac1e1be60e7f704aacd02`, cha `0d4b8c9986fa00f31cfb147c70e0af8e92eb9a87`. Chỉ file `front-end/src/features/profile/ProfileBoundaryPage.tsx` thay đổi. Ahead/behind so develop là 3/0. Typecheck và production build đạt. Vitest mục tiêu 11/11. Browser smoke chạy hai context, login, Friends label, gửi/chấp nhận và reload đã đạt. Check label tương tự giữ nguyên notification LIVE/DEMO, Friends suggestions chưa có API, guest/preview Habit, Quest collaboration và Media placeholder. Báo cáo review nằm trong working tree chưa stage. Source và index của HEAD đã sạch.
