# INT-01B — Vấn đề tuần tự check-in Habit và thưởng lịch sử

**OPEN — PRODUCT_DECISION_REQUIRED.** INT-00R.2 ghi nhận check-in lịch sử qua Backend hiện tại làm tăng XP. Test probe có thể xanh vì ghi nhận hành vi, chưa chứng minh đã xử lý. INT-01B không thay đổi Reward Policy V1, XP/Coin ledger hoặc logic streak.

| Occurrence | Chính sách đề xuất, chờ Owner duyệt |
| --- | --- |
| Lịch ngày hiện tại hợp lệ | Đủ điều kiện theo Reward Policy V1. |
| Trùng occurrence | Không cộng thưởng mới. |
| Backfill thủ công lịch sử | Chỉ lưu lịch sử. Không XP/Coin và không tự khôi phục chuỗi đã mất. |
| Tương lai, ngoài lịch hoặc Habit inactive | Từ chối. |
| Sự kiện hợp lệ đã ghi bởi server, xử lý trễ | Xét theo occurrence và timestamp server có thể đối chiếu. Không đồng nhất với ngày do client khai. |

TV1 triển khai sau duyệt. Cần thống nhất timezone nguồn, cạnh tranh/retry, lịch sửa hoặc tắt, và tính ổn định của ledger. Test phải kiểm ngày hiện tại, lịch sử, tương lai, ngoài lịch, inactive, qua nửa đêm, xử lý trễ có provenance, và số bản ghi ledger/streak.
