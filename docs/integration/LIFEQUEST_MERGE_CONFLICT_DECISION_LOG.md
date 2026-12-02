# LifeQuest — Nhật ký quyết định xung đột

INT-01B.1 không có merge đang thực hiện. `MERGE_HEAD` và unmerged entries rỗng ở preflight. Các mục dưới đây là **đề xuất**, chưa có quyết định resolve merge.

| Vùng | Cạnh tranh đã thấy ở source | Đề xuất review | Trạng thái |
| --- | --- | --- | --- |
| Friends / session / HTTP client | Local Auth refresh + ownership và ba API port từ API branch, client contributor khác DTO | Giữ flow rotation và cache scope, so request ID với user ID, giữ author nguồn thao tác Friends. | OWNER_REVIEW_REQUIRED |
| Notification | Tổ chức local EventBus/REST và nguồn Social Socket.IO | So layout bell/center và API, chỉ dùng Socket sau cổng quyền. | DEFERRED |
| Prisma 25/11 và 26/11 | Develop duplicate DDL, API branch archive 25/11, local delta 26/11, Social mới bỏ 25/11 và giữ 26/11 đầy đủ | DB owner kiểm applied checksum, empty và upgrade có dữ liệu trước chọn lineage. Delta local cần 25/11, do đó ghép xóa của Social với delta sẽ mất dependency. | MIGRATION_BLOCKED |
| Media | API raw + authenticated read, Social multipart + static root | Chọn một contract private storage, kiểm quyền thật trước merge. | SECURITY_BLOCKED |
| Execution và reward | Local in-transaction eligibility/Reward Policy V1, Social thay reward và yêu cầu proof | Đối chiếu transaction và rules có owner duyệt. | OWNER_REVIEW_REQUIRED |
| UI | Nav/route/dashboard/messenger/sheet và tokens có thay đổi ở cả hai nguồn | Review từng màn với fixture cùng viewport, giữ các extension đã kiểm. | SOURCE_REVIEW_ONLY |

Khi có merge được phê duyệt, ghi file, original SHAs, hunk, lý do, quyết định, người duyệt và test. Kết quả hiện tại ở [trạng thái tích lũy](LIFEQUEST_CURRENT_SYSTEM_STATUS.md).
