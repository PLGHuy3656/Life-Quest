# INT-00R.2 — Tích hợp Backend

**Kết luận tại cổng phê duyệt: BLOCKED.** Friends đã chạy trên ứng viên riêng. Media, Socket.IO và chính sách thưởng lịch sử còn chặn phát hành.

| Ref | SHA |
| --- | --- |
| Integration HEAD `integration/full-stack-sync` | `73f947ed7988f70852d00483750554ef979e64a9` |
| Protected `develop` | `e1df29bd10c362074b4b8725c807cf2ad3d4b7ec` |
| Contributor `api_fe_be` | `5e21e2aca4227abe97d5e1e0d91f4d23cb8ad6c6` |
| Contributor `be_api_social` | `06d3caa3f68cf1cbcb73775b6474100ddbd2760b` |

Trước khi chỉnh, integration có 78 staged, 22 unstaged, 3 ở cả hai lớp, 337 untracked. `MERGE_HEAD` và index unmerged đều rỗng. Stash `int01a-pre-sync-wip-int02e` giữ nguyên. Danh sách index, trạng thái, refs, bản sao và patch của bốn tệp Friends được lưu ngoài workspace tại `D:/Development/LifeQuest_Backups/INT00R2_acdf2076ff`. Snapshot giới hạn ở phạm vi sửa, loại DB, env, file upload và credential.

| Hạng mục | Quyết định |
| --- | --- |
| Friends controller và route | ADD, REUSE trực tiếp hunk từ `api_fe_be`. |
| Friends service/repository | MANUAL_RECONCILIATION. Giữ khóa theo cặp, lọc hai chiều khi tìm, EventBus và notification hiện có. Hủy request có predicate owner/PENDING. Accept/reject dùng điều kiện trạng thái ở phép cập nhật. Block/unblock dùng khóa theo cặp và kiểm tra chiều block. |
| Auth/session, config, Docker, reward V1, execution lock, validation, streak, notifications | ALREADY_PRESENT, giữ source hiện có. |
| Public static uploads của Social | UNSAFE, không đưa vào ứng viên. |
| Messenger + Socket.IO | DEFERRED, room/typing, revocation và file authorization cần xử lý. |
| Duo proof, AI Studio, Memories | DEFERRED; scope, media và policy thưởng cần rà tiếp. |
| Công thức thưởng và bắt buộc proof ở Social | CONFLICT với Reward V1 và proof được cấu hình theo quest. |

## Friends runtime

Dưới `/api/v1`, cả ba route dùng Bearer. `DELETE /friend-requests/:requestId` trả 200 và `CANCELLED` cho sender khi pending, 404 nếu không còn request đủ điều kiện. `GET /friends/blocked` trả danh sách người chính tài khoản chặn. `POST /friends/:friendId/unblock` trả 200, chuyển quan hệ thành DECLINED và không tự kết bạn lại. Người ngoài hoặc người bị chặn không có quyền bỏ chặn.

Test HTTP/PostgreSQL ba tài khoản xác nhận hủy, thử hủy lại, list theo chủ sở hữu, block ngược bị từ chối, unblock sai chủ bị từ chối và gửi lại sau unblock. Suite Friends/Social cũ cũng đạt, bao gồm tạo request hai chiều, quyền Social và rút quyền sau block. **INT-01B có thể tiếp tục phần nối giao diện Friends trên ứng viên riêng**. Phát hành toàn stack vẫn bị chặn.

Đối chiếu cuối cho thấy entry index giữ nguyên. Thay đổi nguồn trong checkpoint chỉ ở bốn tệp Friends. TV1/TV3 là phân công đề xuất, cần nhóm xác nhận.

## Tài liệu liên quan

- [INT00R2_FINAL_MIGRATION_VALIDATION.md](INT00R2_FINAL_MIGRATION_VALIDATION.md)
- [INT00R2_MEDIA_SECURITY_REPORT.md](INT00R2_MEDIA_SECURITY_REPORT.md)
- [INT00R2_MESSENGER_SOCKET_RUNTIME_REPORT.md](INT00R2_MESSENGER_SOCKET_RUNTIME_REPORT.md)
- [INT00R2_AI_STUDIO_MEMORIES_CONTRACT.md](INT00R2_AI_STUDIO_MEMORIES_CONTRACT.md)
- [INT00R2_FULL_REGRESSION_RESULTS.md](INT00R2_FULL_REGRESSION_RESULTS.md)
- [INT00R2_UPDATED_BACKEND_GAP_MATRIX.csv](INT00R2_UPDATED_BACKEND_GAP_MATRIX.csv)
