# Hợp đồng đang chờ Antigravity

Published develop hiện ở PR #36. `dc0cb40d5f8e620a80afcd8fb08d89dc6b38fea8` có local tại Int01E và chưa được nhánh remote nào chứa khi kiểm tra.

| Phạm vi | Cần đồng bộ từ MERGE-04-R1 |
| --- | --- |
| Daily Duo / Group Challenge | Shape occurrence theo ngày, ID thực thi, endpoint gửi ảnh bằng chứng, eligibility và lỗi trùng bằng chứng. |
| Group Quest | ID assignment, role/quyền sửa và chọn người, quyền xem tiến độ, cách tổng hợp Chặng và tiến độ chung. |
| Calendar | Liên kết occurrence Challenge và assignment tới detail cùng quy tắc ngày nghiệp vụ. |
| Assignment notifications | Loại, payload, đích deep link và khả năng tải lại REST khi socket reconnect. |
| Mascot Runtime và AI Studio | Đồng bộ sau khi các triển khai tương ứng được công bố. |

Chưa có request nghiệp vụ Mobile thật để tái hiện lỗi Backend hoặc đề xuất thay đổi contract. Đây là danh sách phụ thuộc, không phải báo cáo lỗi. Mobile cần dùng API và Socket.IO hiện có; NiFi tiếp tục do Antigravity vận hành.
