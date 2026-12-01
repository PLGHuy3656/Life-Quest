# INT01J FRONTEND INTEGRATION

UI Messenger FE06A và messengerStore hiện là preview; chưa kết nối API hoặc giả nhận thành công từ server. Cần adapter live, loading/error/reconnect và attachment sau khi contract Backend được kiểm. Giữ nguyên thiết kế hiện tại.

Contributor messagesApi đã được port để chuẩn bị, điều chỉnh đọc pagination envelope. Chưa nối UI, socket client hoặc floating chat.

Đã bổ sung phương thức API cho lời mời và upload ảnh, đồng thời sửa kiểu trả về tạo nhóm. Các component vẫn chưa gọi API này: UI thực, realtime/reconnect, điều khiển nhóm và hiển thị ảnh riêng tư chưa hoàn tất. TypeScript `npx tsc --noEmit` đạt; không suy diễn thành UI runtime PASS.

## Vertical slice tiếp nối

Khi `VITE_MESSENGER_LIVE=true`, MessagesPage và floating chat dùng cùng messengerStore và API: danh sách, mở direct từ Friends, tải/gửi text, gửi lại giữ clientTempId, cursor/read, tải trang cũ, nhóm/invitation/vai trò, upload ảnh và tải ảnh có bearer để hiển thị/lightbox. Socket.IO tái tham gia sau reconnect, yêu cầu REST phục hồi và xử lý typing; không dùng mock thành công. Khi cờ tắt, giữ preview cũ. Các thao tác mới được kiểm qua mock và static, chưa kiểm tích hợp browser/PostgreSQL; không bật trên Primary. Các đoạn trên là trạng thái lịch sử.

Kiểm thử chọn lọc: 15 frontend test đạt (gồm 4 test live adapter/UI với API giả lập, 11 test preview/floating), frontend lint và typecheck đạt. Backend lint, Prisma validate và 4 test socket/policy/validation đạt; test socket có thêm xác thực typing. Không có test nào ở đây chứng minh gửi tin lưu DB, migration upgrade, ACL ảnh thực tế hoặc browser end-to-end.
