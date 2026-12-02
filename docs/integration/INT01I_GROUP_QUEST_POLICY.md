# INT-01I.5 — Chính Sách Quest Nhóm Hợp Tác (Cooperative Group Quest)

## 1. Thiết Kế Hợp Tác Gắn Với Goal
- **Bảng dữ liệu mới:** `GroupQuest` và `GroupQuestParticipant`.
- **Endpoints (`/api/v1/collaboration/group-quests`):**
  - `POST /group-quests`: tạo Quest nhóm hợp tác từ một `Goal` (Quest) hiện có của trưởng nhóm trong hội thoại nhóm và mời các thành viên đã chọn.
  - `POST /group-quests/:groupQuestId/respond`: thành viên được mời chấp nhận (`ACCEPTED`) hoặc từ chối (`REJECTED`) rõ ràng.
  - `POST /group-quests/:groupQuestId/progress`: thành viên đã chấp nhận đóng góp lượt hoàn thành từ `executionId` hợp lệ của mình.

## 2. Ràng Buộc Nghiệp Vụ
- Tiến độ tổng (`totalCompletedCount`) được tính dẫn xuất trực tiếp từ các lượt đóng góp thực tế của thành viên trong PostgreSQL.
- **Không tự phát minh thưởng nhóm:** Không cộng thêm XP/Xu thưởng phụ ngoài chính sách thưởng cá nhân hiện hành.
- Chỉ áp dụng cho hội thoại `GROUP`; yêu cầu tư cách thành viên hợp lệ.
