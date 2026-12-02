# INT-01I.4 — Báo Cáo Thách Đấu Duo & Nhóm Không Đặt Cược (Non-Wagering Challenges)

## 1. Chính Sách Không Đặt Cược (Zero-Wagering Guarantee)
- Loại bỏ hoàn toàn mọi cơ chế đặt cược Xu, ký quỹ (escrow), chuyển Xu giữa người chơi hoặc âm thanh từ nhánh contributor `feat/duo-social-audio`.
- Mở rộng model `Challenge` theo hướng additive (`conversationId`, `mode: DUO | GROUP`, `sourceQuestId`, `targetCount`, `winnerUserId`, `outcome`) và thêm bảng `ChallengeProgressLog` để đảm bảo **idempotency theo `executionId`**.

## 2. Vòng Đời & API (`/api/v1/collaboration/challenges`)
- `POST /challenges`: tạo Thách đấu Duo (1v1) hoặc Thách đấu Nhóm với nhãn UI rõ ràng *"Không đặt cược Xu • Thi đua lành mạnh"*.
- `POST /challenges/:challengeId/respond`: chấp nhận hoặc từ chối rõ ràng.
- `POST /challenges/:challengeId/progress`: ghi nhận tiến độ từ `executionId` đã hoàn thành hợp lệ; gọi lặp lại cùng `executionId` là idempotent (không cộng đúp điểm).
- `POST /challenges/:challengeId/finalize`: tổng kết kết quả xác định (`WIN`, `TIE`, `INCOMPLETE`), cập nhật xếp hạng mà **không thay đổi số dư Xu** của bất kỳ ai.
- `POST /challenges/:challengeId/cancel`: người tạo hủy thách đấu chưa kết thúc.
