# INT01J BE API SOCIAL REUSE MATRIX

| Nguồn 632a034 | Phân loại | Bằng chứng và trạng thái |
| --- | --- | --- |
| backend/prisma/schema.prisma và migration 20261129141544_add_messaging_realtime | RECONCILED | Tên model, directKey, role, joinedAt, muted, lastReadMessageId, clientTempId và attachment tại schema nháp; thêm ràng buộc, invitation và soft lifecycle. Chưa chạy DB. |
| messagesValidation.js | RECONCILED | Sao chép cấu trúc Joi, chặn SYSTEM/metadata do client, yêu cầu clientTempId. Unit test validator đạt. IMAGE chưa được service chấp nhận. |
| messagesService/Repository | RECONCILED_PARTIAL | Kế thừa directKey, transaction và cursor trong service draft; chưa dùng routes, PostgreSQL QA hoặc đủ chức năng. |
| messagesController/Route | DEFERRED | API family đã audit, chưa port hoặc mount. |
| socketServer.js | RECONCILED_PARTIAL | Foundation session-bound từ INT-00R.2d, chưa hỗ trợ các event Messenger. |
| messagesApi | RECONCILED | Port DTO/client contributor, giữ pagination envelope, giới hạn kiểu client. Chưa nối UI. |
| socketClient, MessagesPage và floating chat | DEFERRED | Đã đối chiếu source, chưa nối live. |

Nguồn và hành vi là SOURCE_PORTED_ONLY. Commit contributor chưa reachable; không có reuse percentage.

## Vertical slice tiếp nối

| Thành phần | Trạng thái thực tế |
| --- | --- |
| Repository / Service | Đã điều chỉnh các phép tìm member, directKey, tạo direct và tra clientTempId để nhận transaction; nhiều truy vấn còn trong service. |
| Controller / Route | REST đã mount sau `MESSENGER_ENABLED`; controller điều phối direct/history/send/read, các thao tác nhóm còn gọi service trực tiếp từ route. |
| messagesApi / mappers | Đã điều chỉnh DTO, invitation, nhóm và upload; mapping dùng cùng cấu trúc component hiện tại. |
| MessagesPage / FloatingChat | Nhánh live dùng shared messengerStore, API và socket; ảnh dùng bearer và object URL, không phải URL công khai. Chưa có QA thực tế. |
| Socket.IO | Dùng gateway INT-00R.2d và session sid; typing có kiểm membership/rate limit, client nối lại và phục hồi qua REST. Chưa có QA tích hợp thật. |

Các dòng mô tả trước mục này là trạng thái lịch sử. Branch contributor chưa reachable; normal merge phối hợp vẫn chờ.

## Bằng chứng QA branch-local

Migration được reconcile cài mới 16/16 và upgrade fixture 15→16, drift 0. Tám test PostgreSQL chọn lọc đã kiểm directKey đồng thời, clientTempId, cursor, một phần group/role và hai cặp race. Bốn test socket/policy dùng session adapter giả lập đạt; chưa có kiểm thử PostgreSQL-backed session, Media ACL hoặc live browser. Commit `632a0343ae570e856f6fe8c60bb050a5c829e630` vẫn không phải tổ tiên của HEAD; không suy diễn QA branch-local thành ancestry đã tích hợp.
