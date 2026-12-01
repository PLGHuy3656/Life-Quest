# LifeQuest — Backlog UI và nghiệm thu

| Mục | Phân loại | Ưu tiên | Xử lý |
| --- | --- | --- | --- |
| Nhãn tab Friends nói preview khi live | UX defect | P1 | MERGE-01B sửa theo nguồn live/demo. Kiểm phiên thật hai tài khoản, giữ preview hợp lệ. |
| Binary upload/Photo Proof riêng tư | Missing SRS functionality / Security defect | P0 | Chặn server. INT-00R.2c kiểm upload/read/delete và audience. Dùng form evidence hiện tại khi Backend đạt. |
| Messenger membership, typing và revocation | Security defect | P0 nếu được kích hoạt | Giữ route ngoài UAT. INT-00R.2d đối chiếu token/session, room member và callback revoke. |
| Duo Proof và Memories | Missing SRS functionality nếu Owner chỉ định, còn lại Optional enhancement | P1/P2 | Duo core theo FR §16. Duo binary và Cinema scope xét riêng, chờ private media/consent. |
| AI Studio plan accept và reward | API contract defect / Security defect | P1 | Kiểm reward từ server và persistence idempotent trước khi nối UI. Minigame đưa backlog tùy chọn. |
| Rail, entry AI và decoration của contributor | Optional enhancement | P2 | Giữ thiết kế FE-19E. Duyệt riêng phần giúp truy cập tính năng đã chọn. |
| Auth reset chưa live | Missing SRS functionality | P1 | Đăng ký gap riêng. UAT hiện tập trung login, refresh/restore và logout. |
| Social browser preview khác dữ liệu live | UX review | P2 | Dùng ảnh cùng route/viewport và ghi nguồn dữ liệu; sửa shell nếu có lỗi chức năng hoặc accessibility. |

Owner dùng [phiếu UAT](MERGE01_UAT01_MANUAL_TEST_GUIDE.md). Critical functional/contract/security chặn publication. Optional visuals không chặn backend validation độc lập khi scope chưa duyệt.
