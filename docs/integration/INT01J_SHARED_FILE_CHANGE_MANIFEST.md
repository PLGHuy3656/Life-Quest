# INT01J SHARED FILE CHANGE MANIFEST

Continuation thêm backend/src/modules/messenger-policy và test của module, cùng docs. Không sửa schema, migrations, shared Media/Friends, routes, app bootstrap hay Frontend trong continuation này. Shared changes từ INT-00R.2d gồm authService, package/lock và server bootstrap opt-in, chờ coordinator review.

## Contributor-first cập nhật

Thêm schema.prisma và migration branch-local INT-01J, validator và service messages draft. Không sửa 15 migration gốc, shared Media/Friends hoặc routes. Schema và migration cần phối hợp coordinator/Antigravity trước publication.

## Cập nhật tiếp theo

Có thay đổi branch-local Friends (unfriend dùng cùng transaction lock với block), Media (namespace và ACL ảnh tin nhắn), routes và server bootstrap (cờ mặc định tắt), socket gateway và messagesApi frontend. Phải review các seam này với coordinator/Antigravity; chưa xác nhận hợp nhất hoặc runtime. Không chỉnh sửa 15 migration gốc, Primary hay worktree Antigravity.
