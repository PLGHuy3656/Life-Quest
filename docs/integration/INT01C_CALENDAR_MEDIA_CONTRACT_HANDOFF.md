# INT-01C — Hợp đồng Calendar Media

Today và Journey Calendar đọc dữ liệu lịch và execution của chủ tài khoản. INT-01C bổ sung trường vào GET `/api/v1/executions/:executionId/proofs`, giữ shape mảng proof hiện có.

| Trường | Nguồn |
| --- | --- |
| `executionId` | `QuestProof.executionId`. Identity của từng lần thực hiện. |
| `businessDate` | YYYY-MM-DD theo `Asia/Ho_Chi_Minh`. Lịch lặp ưu tiên `scheduledAt`, rồi `startedAt` và `completedAt`. Task một lần ưu tiên `completedAt`, rồi `scheduledAt` và `startedAt`. |
| `status` | `QuestExecution.status`. UI ảnh Calendar chỉ lấy COMPLETED. |
| `mediaId` và `url` | ID metadata thật. URL Media chỉ có với proof hợp lệ. GET ảnh kiểm chủ tài khoản của execution. |
| `taskTitle` | Tiêu đề hiện tại của Task/Habit thuộc execution. |

Web dùng danh sách executions đúng tài khoản để tìm ứng viên, rồi xác nhận ngày và trạng thái bằng GET proof. Ở Lịch → Hôm nay → Ngày, ảnh hợp lệ xuất hiện cùng tiêu đề. Bytes được đọc từ Media đang lưu, dùng Bearer header và blob URL. Ảnh nằm trong phần ảnh minh chứng riêng của ngày. Lịch sử, bộ lọc, duyệt ảnh theo ngày và Moments/Albums/Memories tiếp tục ở INT-01D và INT-01G. [Ca kiểm trình duyệt](INT01C_FULL_REGRESSION_RESULTS.md)
