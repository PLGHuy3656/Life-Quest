# INT01J SHARED FILE CHANGE MANIFEST

Continuation thêm backend/src/modules/messenger-policy và test của module, cùng docs. Không sửa schema, migrations, shared Media/Friends, routes, app bootstrap hay Frontend trong continuation này. Shared changes từ INT-00R.2d gồm authService, package/lock và server bootstrap opt-in, chờ coordinator review.

## Contributor-first cập nhật

Thêm schema.prisma và migration branch-local INT-01J, validator và service messages draft. Không sửa 15 migration gốc, shared Media/Friends hoặc routes. Schema và migration cần phối hợp coordinator/Antigravity trước publication.

## Cập nhật tiếp theo

Có thay đổi branch-local Friends (unfriend dùng cùng transaction lock với block), Media (namespace và ACL ảnh tin nhắn), routes và server bootstrap (cờ mặc định tắt), socket gateway và messagesApi frontend. Phải review các seam này với coordinator/Antigravity; chưa xác nhận hợp nhất hoặc runtime. Không chỉnh sửa 15 migration gốc, Primary hay worktree Antigravity.

Tiếp nối sửa Media ACL để đọc dưới conversation lock, thêm Socket.IO client `4.8.3` ở frontend và hai cờ môi trường mẫu, kết nối shared messengerStore và FriendsHub. Cần điều phối lock contract Friends, LOCAL_PRIVATE_V1, schema/migration Social và dependency/bootstrap trước tích hợp chung; chưa sửa worktree của Antigravity.

Đã chuẩn bị proxy websocket `/socket.io/` trong Vite và cấu hình nginx local; chưa khởi động hoặc thay đổi container đang chạy để áp dụng cấu hình này.

Exclusive QA phát hiện PrismaPg bỏ qua schema từ DATABASE_URL, đã sửa `backend/src/config/database.js`; shared adapter phải được review và đưa vào candidate sau kiểm thử kết hợp. Track A `4f9f4518` dùng cùng key `friendship:<min>:<max>` cho block nhưng `removeFriend` và `deleteFriendship` vẫn không nhận transaction/không khóa; MERGE-03 phải giữ contract transaction pair-lock của nhánh Messenger và các kiểm tra active user bổ sung của Track A. Cả hai nhánh có migration prefix `20261201190000` với tên domain khác nhau; giữ nguyên lịch sử đã áp dụng, review thứ tự và chạy fresh/populated combined QA, không tự ý sửa checksum. Hợp nhất additive Media `social/` và `messages/`, giữ kiểm tra từng purpose và ACL riêng; không cho proof private đi qua seam upload tin nhắn.
