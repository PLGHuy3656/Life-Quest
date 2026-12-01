# INT01J MIGRATION COORDINATION

Baseline có 15 migration. Proposal chưa tạo hoặc áp dụng migration. Đề xuất review Conversation directKey unique, ConversationMember unique conversation/user với leftAt bảo toàn lịch sử, Message unique conversation/sender/clientRequestId, index (conversationId, createdAt, id) cho keyset pagination, read cursor ràng buộc cùng conversation, MessageAttachment liên kết Media và invitation state khi policy được duyệt. Cần so với 20261129141544_add_messaging_realtime của contributor và migration Social do Antigravity tạo. Sau phối hợp cần kiểm fresh 0→15+N và populated 15→15+N trên QA riêng, checksum 15 cũ và drift 0.

## Contributor-first cập nhật

Đã tạo branch-local `20261201190000_int01j_messenger` từ diff schema baseline 15 sang schema nháp, bổ sung partial unique cho pending invitation. Prisma validate đạt; chưa áp dụng migration ở bất kỳ database nào. Phải đối chiếu và reconcile với migration gốc của contributor cũng như Social trước khi kiểm fresh/populated.
