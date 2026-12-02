# INT01J MIGRATION COORDINATION

Baseline có 15 migration. Proposal chưa tạo hoặc áp dụng migration. Đề xuất review Conversation directKey unique, ConversationMember unique conversation/user với leftAt bảo toàn lịch sử, Message unique conversation/sender/clientRequestId, index (conversationId, createdAt, id) cho keyset pagination, read cursor ràng buộc cùng conversation, MessageAttachment liên kết Media và invitation state khi policy được duyệt. Cần so với 20261129141544_add_messaging_realtime của contributor và migration Social do Antigravity tạo. Sau phối hợp cần kiểm fresh 0→15+N và populated 15→15+N trên QA riêng, checksum 15 cũ và drift 0.

## Contributor-first cập nhật

Đã tạo branch-local `20261201190000_int01j_messenger` từ diff schema baseline 15 sang schema nháp, bổ sung partial unique cho pending invitation. Prisma validate đạt; chưa áp dụng migration ở bất kỳ database nào. Phải đối chiếu và reconcile với migration gốc của contributor cũng như Social trước khi kiểm fresh/populated.

## Exclusive QA — 2026-12-01

- Database `lifequest_codex_qa`, volume `lifequest-codex-qa_codex_qa_pgdata`; schema mới `int01j_fresh_20261201`: migrate deploy **16/16** thành công.
- Schema `int01j_upgrade2_20261201`: triển khai 15 migration baseline, chèn fixture tổng hợp, sau đó triển khai migration INT01J thứ 16. Prisma migrate diff báo **No difference detected**. User, Task, Habit/schedule, Proof, Media, XP, Coin và Heart fixture được kiểm tra sau nâng cấp; XP=456, Coin=78, Heart=2 và các bản ghi dự kiến vẫn còn. Đây không phải combined Social/Messenger QA.
- `git diff 1d44c48..HEAD -- backend/prisma/migrations` chỉ liệt kê migration Messenger; 15 migration nền không đổi. SHA-256 migration Messenger: `c51ffb6e4f11af5b6dbddc7fe0494b9606a50c1010c904cb9d50c694d5d3724a`.
- Lần thử đầu bộc lộ PrismaPg adapter bỏ qua `?schema=`: fixture tổng hợp và bốn user thử đã được tạo trong schema `public` của **QA database**, không phải schema chỉ định. Không xóa chúng; không có migration được áp dụng vào `public`. Adapter đã sửa và kiểm lại bằng DB thật. Schema `int01j_upgrade_20261201` là lần thử không hợp lệ cho chứng minh dữ liệu nâng cấp; dùng kết quả `upgrade2` ở trên.
- QA container được dừng khi NiFi của Antigravity chạy; exit code 137, `OOMKilled=false`, log ghi fast shutdown và bắt đầu checkpoint nhưng chưa xác nhận hoàn tất. Volume được giữ; cần kiểm PostgreSQL recovery khi có slot QA tiếp theo.

### SHA-256 files tại thời điểm QA

- `20261030210412_create_user`: `7e54fbffbee6d9a261a9b42b54676b464d8096531f99f8083e6d95ce0784fe99`
- `20261102090731_create_goal`: `e5f2803d5ab17945b31d797f053572bfdd2ddd1cd82463a1a2b3315c2fda8cec`
- `20261110120806_create_milestone`: `a330ccd0d5c46fec61e0e842fc3447b2de06ee4b6d318c468462a5053087c27c`
- `20261112132846_add_milestone_deleted_at`: `22daaa114c5bc8bdd91a7236754fef0b2428f98cf3276bb7a1ddaae674b17154`
- `20261113042238_create_quest`: `f9fe0e834e0748132957ba2f96c08f431c4f6ad6ad4298dd38702deebef03af8`
- `20261113062230_add_quest_deleted_at`: `f162c989a773c0842a483ef51bbe40dced16c4a9657096cb1a4b5165229e6b3b`
- `20261113064132_add_delete_at_quest`: `b914e8406efdf0475718430a3082b9ca0d58b88864d2878bb4e153bb3cd8e546`
- `20261113111525_add_quest_is_pinned`: `47adc76f9266f4234366d43b3398d06e5921fff01fc8c59c3355c8a2e06f1472`
- `20261115085330_add_quest_fields`: `936236a54df2f4fe6f0c1f33dc5613aeefba8d806cbcbb57d2df659682427a26`
- `20261125054500_add_auth_user_schedule_today`: `0846e7b90e8032b9e9f679c1ce3e04f729c69b445f8c84f1aed841d43d5cff11`
- `20261126093728_init_all_remaining_modules`: `2687e4a0b3fd2811310b0b7a7180f3d18f10182f823692b52c45f667a625eb64`
- `20261128115514_add_auth_profile_settings_fields`: `82486363f267a9532db075bce183908d0eac66f60b7c247b62a9f86141dee008`
- `20261128120741_add_session_metadata`: `99f5e496e18e057325f99f44c7d220314ef91818baebed16dbd5ebde3f12611e`
- `20261201150000_add_proof_integrity_and_consumption`: `afb9953983b8f181872788d314d86a221408e93c078c16ce22b6dbde4786b332`
- `20261201163000_add_heart_system_and_daily_evaluation`: `0e1679e0abd766728ae6d8b37c18f682251bab0515ea3d537497ea3e1a58f602`
- `20261201190000_int01j_messenger`: `c51ffb6e4f11af5b6dbddc7fe0494b9606a50c1010c904cb9d50c694d5d3724a`
