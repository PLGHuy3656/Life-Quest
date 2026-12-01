# INT01J SECURITY REGRESSION RESULTS

Prisma validate schema nháp PASS, migrate diff tạo SQL offline từ baseline. node --test ba file realtime/validator 4/4 và backend lint PASS. Đây là static/unit, không có PostgreSQL, runtime messagesService, membership, block, invitation, Media, read/unread hoặc browser QA. QA nặng chờ slot và nguồn lực.

Frontend typecheck PASS. Service group/direct và migration chưa được kiểm bằng PostgreSQL. Không coi lint là chứng minh policy, atomicity hay authorization.
# Exclusive QA — 2026-12-01

PostgreSQL thật trong `int01j_fresh_20261201`: **8/8 test chọn lọc đạt**: direct ủy quyền, tạo direct đồng thời, persistence/idempotency, một số quyền nhóm/invite/rejoin, read cursor và pagination, unfriend/block giữ history, send-vs-block và send-vs-removal. Mỗi kịch bản race mới được chạy một lần, không coi là chứng minh toàn bộ race matrix. Không có live HTTP/session/media ACL/browser hoặc full regression trong lượt này.

Đã sửa `src/config/database.js` để truyền schema từ DATABASE_URL cho PrismaPg. Trước sửa, Prisma migrations dùng schema trong URL nhưng Prisma adapter truy cập `public`; ghi nhận chi tiết trong báo cáo migration. Backend lint đạt sau sửa. Chưa kiểm combined với Track A.

Sau khi dừng QA PostgreSQL: backend lint và frontend lint đạt; 4 test socket/policy/validation với session giả lập đạt. Backend build/full integration, frontend typecheck/build/full Vitest và cả hai bộ Playwright chưa chạy ở lượt QA này vì phải nhường tài nguyên cho Antigravity NiFi. Không lấy kết quả của lượt trước thay cho lượt này.
