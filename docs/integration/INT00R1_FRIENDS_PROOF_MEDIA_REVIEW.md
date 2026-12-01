# INT-00R1 — Rà soát Friends, Proof và Media

## Friends

`origin/api_fe_be:backend/src/modules/friends/friendsRoute.js` bổ sung `GET /friends/blocked`, `POST /friends/:friendId/unblock` và `DELETE /friend-requests/:requestId`, dưới `/api/v1`. Tất cả dùng Bearer. Joi kiểm tra ID ở hai route mutation. `friendsService.js:108` chỉ cho người gửi hủy request pending. `friendsRepository.js` lọc danh sách block bằng requester hiện tại và status BLOCKED. `friendsService.js:158` chỉ cho người chặn bỏ chặn, chuyển sang DECLINED và xóa mốc thời gian. Cần test phản hồi đối xứng và refresh UI sau các thao tác đồng thời. Working tree có các thao tác cơ bản nhưng chưa mount ba route này.

## Proof và Media

| Tiêu chí | Đọc mã nguồn | Trạng thái |
| --- | --- | --- |
| Upload | `proofsRoute.js:24` dùng Bearer và raw `image/*` đến 8 MB. `proofsController.js:31–86` kiểm tra chữ ký ảnh jpeg/png/gif/webp/avif, cấp khóa server, trả 201 kèm metadata. | Có trên nhánh API. Chưa chạy upload thật. |
| Metadata và ổ đĩa | Ghi dưới `backend/uploads` tính tương đối từ module, dùng bản ghi Media và xóa file khi lưu metadata thất bại. Build có thể đổi vị trí thực tế vì root tính từ `import.meta.url`. | Đã thấy trong mã. Cần xác minh đường dẫn runtime và quyền thư mục. |
| Task và evidence-required | `POST /executions/:executionId/proofs` yêu cầu media UUID. `proofsService.js` xác minh owner execution và owner media, mặc định PRIVATE. `executionsService.js:271` kiểm tra proof trước khi hoàn thành. | Metadata đã có ở integration. Working tree chưa có đường upload. |
| File riêng tư | `GET /media/:mediaId/content` trả bytes cho owner. `DELETE /media/:mediaId` kiểm tra owner và từ chối nếu còn tham chiếu. `GET /posts/:postId/media/:mediaId/content` xét quyền xem post và association. | Kiểm tra nguồn. Cross-account, cache, lỗi dọn file và cạnh tranh delete còn mở. |
| Block và quyền bài đăng | `socialService.js:6–19` của API cho owner hoặc PUBLIC qua trước khi kiểm tra quan hệ. FRIENDS phải ACCEPTED và PRIVATE giới hạn owner. | Cần xác nhận yêu cầu PUBLIC sau block và giữ hành vi chặn đúng policy. |
| Docker | Compose integration chỉ mount volume PostgreSQL. Không có volume dành cho upload. Nhánh API có ảnh được track trong `backend/uploads/proofs`. | Chưa xác minh persistence khi recreate. Cần rà nguồn gốc ảnh và phương án lưu trữ. |

Chọn lại một đường upload từ nhánh API sau khi duyệt lineage, thiết kế mount dưới root runtime, và kiểm tra hai tài khoản trên DB/storage riêng. Kỳ vọng là ảnh hợp lệ lưu và đọc đúng quyền, ảnh không hợp lệ bị từ chối, proof hợp lệ mở khóa hoàn thành, người khác không đọc/xóa được, block hoặc đổi visibility được áp dụng theo policy. Cần xác minh trạng thái Media, CORS cho header upload và tính nhất quán giữa file và metadata.
