# INT-00R1 — Rà soát tính toàn vẹn XP Habit

**P0 cần xác minh khi phát hành.** Phân tích tĩnh cho thấy đường cấp thưởng còn thiếu quyết định rõ ràng về ngày đủ điều kiện. Chưa có kết quả runtime mới xác nhận tăng XP cho check-in quá khứ.

- `backend/src/modules/executions/executionsService.js:47–126` kiểm tra phạm vi lịch, ngày trong tuần và quyền sở hữu quest/schedule. Việc kiểm tra occurrence hợp lệ theo lịch khác với việc kiểm tra occurrence có được thưởng ở thời điểm hoàn thành hay không.
- `executionsService.js:279–331` dùng khóa transaction theo quest, tra completion cùng occurrence theo timezone, cập nhật trạng thái bằng claim nguyên tử, ghi thưởng và gọi cập nhật streak trong transaction. Đây là bằng chứng nguồn cho việc chống trùng, cần kiểm tra retry và concurrency trên Postgres.
- Streak dùng thời điểm hoàn thành. Phân giải policy cho ngày occurrence, ngày tài khoản và timezone lịch trước khi hợp nhất code thưởng. Hành vi khi đổi múi giờ, qua nửa đêm hoặc sửa lịch giữa hai lần thao tác cần được kiểm thử.
- Nhánh API chỉ thay bộ lọc trong `executionsController.js` và wiring danh sách theo quest trong phần liên quan. Diff của `executionsService.js` với develop không có bản sửa eligibility. Giữ các guard và giao dịch của integration khi hợp nhất controller.
- `INT02B2_REWARD_POLICY_V1.md` mô tả kinh tế Task. Quy tắc FE18F về cửa sổ Habit Duel không xác định chính sách backfill Habit thường. **PRODUCT_DECISION_REQUIRED** cho giới hạn ngày, trường hợp muộn và cách xử lý lịch sử.

Tiêu chí xác nhận trên DB dùng một lần gồm ownership giữa hai tài khoản, không tăng ledger cho ngày bị policy loại, tối đa một thưởng cho occurrence hợp lệ khi retry hoặc đồng thời, và kiểm chứng ranh giới ngày theo timezone đã phê duyệt. Audit giữ nguyên Backend.
