# INT01J FRONTEND INTEGRATION

UI Messenger FE06A và messengerStore hiện là preview; chưa kết nối API hoặc giả nhận thành công từ server. Cần adapter live, loading/error/reconnect và attachment sau khi contract Backend được kiểm. Giữ nguyên thiết kế hiện tại.

Contributor messagesApi đã được port để chuẩn bị, điều chỉnh đọc pagination envelope. Chưa nối UI, socket client hoặc floating chat.

Đã bổ sung phương thức API cho lời mời và upload ảnh, đồng thời sửa kiểu trả về tạo nhóm. Các component vẫn chưa gọi API này: UI thực, realtime/reconnect, điều khiển nhóm và hiển thị ảnh riêng tư chưa hoàn tất. TypeScript `npx tsc --noEmit` đạt; không suy diễn thành UI runtime PASS.
