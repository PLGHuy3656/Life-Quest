# INT-00R.2 — Hợp đồng AI Studio, Duo Proof và Memories

## AI Studio

Nhánh Social có generate, đọc/sửa plan, regenerate, accept/apply và reject dưới `/api/v1/ai-plans`. Nhánh gọi AI Pipeline, có Gemini và fallback. Bearer và Joi có ở các route được rà. `aiPlansService.js` nhận số thưởng khi chuẩn hóa plan và truyền `q.xpReward`, `q.coinReward` vào tạo quest khi accept (dòng 379–380). Cần thay bằng tính thưởng phía server theo Reward Policy V1 và kiểm transaction/retry trước khi chấp nhận hợp đồng. Các lỗi accept đã ghi trước đây chưa được xác minh bằng runtime. Kiểm cost/rate limit, đầu vào, output validation và fallback bằng doubles trước khi dùng provider thật. Không gọi AI trả phí và không thêm credential.

## Duo Proof và Memories

Nhánh Social có GET/POST `/api/v1/duos/:duoId/proofs` và route tương tự cho challenges. Model lưu scope, media, user và dayKey. Thực thi participant, association, completion, duplicate submission và reward chưa được xác minh runtime. Đường này phụ thuộc Media được bảo vệ và chính sách Habit Duel được duyệt.

`POST /api/v1/ai-social/memories-collage` chuyển actor tới AI Pipeline, hỗ trợ dữ liệu mock khi trống và ghi behavior event. Có khả năng tạo collage/preview theo dữ liệu đầu vào. Chưa có bằng chứng về CRUD Locket Moments, lịch sử ảnh cá nhân, lưu ảnh, Albums cá nhân, xóa ảnh hay chính sách lưu trữ. TV3 đề xuất chốt contract và test plan acceptance an toàn; TV1 xác minh quyền truy cập Media và dữ liệu Social.
