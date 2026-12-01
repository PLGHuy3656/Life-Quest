# INT-00R.2 — Xác minh migration

Ứng viên Friends giữ **13** migration đang có. Prisma validate/generate thành công. `migrate deploy` trên DB mới áp dụng 13/13, `migrate status` báo up to date và `migrate diff --from-config-datasource --to-schema prisma/schema.prisma --exit-code` trả 0. Delta 26/11 vẫn tách các khai báo đã có từ 25/11.

Chuỗi SQL nghiên cứu có **19 ID duy nhất**. Ngoài 13 tệp nền, ba bản API thêm Goal.priority, Milestone dates/Focus target và SocialPostMedia. Ba bản Social thêm enum ConversationType/ConversationMemberRole/MessageType, bốn bảng chat cùng unique key thành viên/direct và index lịch sử, enum ProofScopeType cùng DuoChallengeProof có FK User/Media, rồi thêm Duo.title/durationDays và Streak.multiplierLocked. Hai file lịch sử nguyên bản của nhánh Social tiếp tục trùng DDL với nhau. Đã dùng bản delta integration trong mọi phép thử SQL.

| Phép thử PostgreSQL 18 cô lập | Kết quả |
| --- | --- |
| A. DB trắng, thứ tự theo ID | 19/19 SQL chạy được. |
| B. Baseline 11 migration main-compatible dựng bằng SQL | 11 + 8 đạt. |
| C. Schema 16 đã thử trước đây | 16 + 3 đạt bằng SQL; cần quyết định thứ tự tracking Prisma vì một số ID Social sớm hơn ID API cuối. |
| D. Bản sao schema-only từ integration đang chạy | Restore schema và phần SQL mới đạt. Không sao chép user data hay các hàng lịch sử migration. Upgrade có dữ liệu và metadata Prisma thực tế vẫn chưa xác minh. |

A–D sử dụng `docker exec -i <disposable> psql -U postgres -d <db> -X -q -v ON_ERROR_STOP=1 --single-transaction`. D dùng `pg_dump --schema-only --no-owner --no-privileges` từ demo. Kết quả 19 chỉ xác minh DDL, chưa có Prisma schema kết hợp đã duyệt. Không thay file migration trong repo và không ghi lịch sử migration demo. Phát hành đường Social vẫn MIGRATION_BLOCKED.
