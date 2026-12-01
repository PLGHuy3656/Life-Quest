# INT01J SECURITY REGRESSION RESULTS

Prisma validate schema nháp PASS, migrate diff tạo SQL offline từ baseline. node --test ba file realtime/validator 4/4 và backend lint PASS. Đây là static/unit, không có PostgreSQL, runtime messagesService, membership, block, invitation, Media, read/unread hoặc browser QA. QA nặng chờ slot và nguồn lực.

Frontend typecheck PASS. Service group/direct và migration chưa được kiểm bằng PostgreSQL. Không coi lint là chứng minh policy, atomicity hay authorization.
