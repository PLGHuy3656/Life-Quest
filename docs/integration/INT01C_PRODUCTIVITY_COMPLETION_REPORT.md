# INT-01C — Hoàn thiện Task, Quest và Epic

| Phạm vi | Luồng hiện có và đối chiếu |
| --- | --- |
| Task độc lập | Web tạo từ Fox/Quick Create. Task Detail cho sửa, đặt lịch, ghim, lưu trữ, khôi phục và xóa mềm theo chính sách Backend. Thao tác hoàn thành từ danh sách mở Task Detail để gửi ảnh. |
| Quest | Web dùng Goal qua `/goals`. Progress dựa trên execution của Task. Tạo và sửa Goal kiểm ngày bắt đầu trước hạn. |
| Epic | Web dùng Milestone qua `/goals/:id/milestones`. Task có thể gắn trực tiếp vào Quest hoặc vào Epic của Quest đó. Backend kiểm chủ sở hữu và quan hệ Goal–Milestone. |
| Lịch và thực hiện | QuestSchedule lưu lịch một lần hoặc lặp. QuestExecution lưu trạng thái, thời điểm và giá trị thực hiện. Today và Lịch hành trình đọc dữ liệu lịch/execution theo tài khoản. |
| Minh chứng | Mọi completion mới đi qua kiểm tra ảnh hợp lệ trên Backend, kể cả Task cũ có cấu hình `NONE`. Task Detail chỉ bật Hoàn thành sau khi GET proof xác nhận ảnh đã lưu. Habit giữ check-in theo occurrence hợp lệ với ảnh. |
| Thưởng | Reward Policy V1 và transaction hiện có cấp XP/Coin/Level khi hoàn thành. Các ca thiếu proof, thi hành đồng thời, sai chủ sở hữu, và lặp occurrence được kiểm trong suite. Dữ liệu hoàn thành và sổ thưởng lịch sử giữ nguyên. |

Căn cứ đánh giá là phạm vi owner phê duyệt trong brief INT-01C, [đối chiếu SRS hiện có](INT00R_SRS_COMPLIANCE_MATRIX.md) và những luồng có bằng chứng runtime. Bản SRS chính thức có phê duyệt chưa được xác định trong workspace. Xem [kết quả từng suite](INT01C_FULL_REGRESSION_RESULTS.md).
