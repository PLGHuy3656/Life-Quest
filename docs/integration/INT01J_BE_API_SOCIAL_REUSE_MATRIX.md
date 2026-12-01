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
