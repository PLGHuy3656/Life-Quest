# INT-00R.2c — Ảnh bắt buộc cho Task và Habit

Task thường, Task con của Goal/Quest và Milestone/Epic dùng cùng pipeline. Sau khi Bắt đầu, ảnh chọn mới là preview. API upload tạo Media và QuestProof PRIVATE gắn với execution. Nút Hoàn thành chỉ bật khi API xác nhận ảnh. Service hoàn thành giữ khóa theo Task và xác minh owner, proof, mục tiêu, ngày/lịch, trạng thái và file. Claim execution, Quest.completedAt cho Task không lặp, streak đủ điều kiện và XP/Coin ledger vẫn trong transaction. Giữ công thức và ngưỡng Level hiện có.

Habit giữ cấu trúc Task lặp và dùng cùng API upload/completion. Check-in mở Habit Detail, chọn ảnh, rồi upload và hoàn thành. Nếu ảnh lỗi, UI giữ ảnh để thử lại và tái sử dụng execution IN_PROGRESS trong ngày. Giữ khóa không nhân thưởng. Lịch hằng ngày, tuần, tháng dùng interval và ngày hợp lệ. Check-in áp dụng ngày hiện tại Asia/Ho_Chi_Minh, vẫn kiểm cửa sổ và quy tắc của schedule.

Policy mới kích hoạt từ khi Backend mới chạy. Cả execution đang làm và execution tạo mới đều cần ảnh hợp lệ khi hoàn thành, kể cả proofRequirement legacy là NONE/OPTIONAL. Completion và reward đã ghi trước đó còn nguyên. Lịch quá khứ và tương lai chưa đủ điều kiện check-in. Policy thưởng backfill dài hạn tiếp tục mở. Ảnh chứng minh hệ thống đã nhận ảnh hợp lệ, không xác nhận hoạt động thực tế.
