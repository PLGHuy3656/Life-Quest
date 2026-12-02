# MERGE-01B — Lịch sử migration của các môi trường đích

> Bằng chứng lịch sử MERGE-01B. PR đã merge trong MERGE-01C. Theo quyết định Owner, DB staging/production là NOT_APPLICABLE. Dùng [UAT-01 chính thức](MERGE01C_OFFICIAL_UAT01.md) và [chính sách migration local](MERGE01C_LOCAL_DATABASE_POLICY.md) cho thao tác hiện hành.

Kiểm ngày 30/11/2026 theo giờ Việt Nam. Phân loại `VERIFIED_LINEAGE` cho môi trường được đọc trực tiếp, `SYNTHETIC_COMPATIBLE` cho bản tổng hợp tương thích, `UNKNOWN_LINEAGE` cho môi trường chưa xác nhận và `INCOMPATIBLE_LINEAGE` cho lịch sử không thể dùng đường deploy chuẩn. Môi trường unknown hoặc incompatible có trạng thái deploy **BLOCKED**.

| Môi trường và owner | PostgreSQL, mục đích và lịch sử | Schema, lưu trữ và backup | Automation, đường nâng cấp và duyệt |
| --- | --- | --- | --- |
| Demo local `lifequest-int01a2`. TV1 / DB owner xác nhận trách nhiệm | **VERIFIED_LINEAGE**. Demo đang dùng PostgreSQL 18.7, có 11 migration, tất cả finished, mỗi bản 1 bước, 0 failed và 0 rolled back. | Catalog public khớp bản tổng hợp 11 migration. Bảng theo dõi Prisma được đối chiếu riêng. Named volume `lifequest-int01a2_lifequest_int01a2_pgdata`. Backup demo thật và khả năng restore chưa được xác nhận. | Container Backend chạy Prisma trước server khi khởi động. Đường đã thử tương ứng 11→13 áp dụng hai bản 28/11. Rollout demo chờ backup kiểm được, cửa sổ thay đổi và phê duyệt riêng. |
| UAT-01 local. Project owner nghiệm thu, Integration QA vận hành | **VERIFIED_LINEAGE**. PostgreSQL 18.7, 13 finished, 0 failed; checksum trùng canonical. Mục đích UAT với dữ liệu tổng hợp. | 164 khối DDL trùng bootstrap. Named volume `lifequest-uat01_uat01_pgdata`. Bootstrap sạch đã sao lưu, dữ liệu phiên UAT giữ trên volume. | Bootstrap chỉ nạp lần đầu. Backend start không migrate. Stop/start giữ dữ liệu và hai sample login đạt. Không dùng làm đích staging hoặc production. |
| MERGE-01 QA. Integration QA quản lý | **SYNTHETIC_COMPATIBLE**. PostgreSQL 18.7, PostgreSQL QA đã dừng. Các ca gồm fresh 13, main-prefix 10→13, demo-prefix 11→13, restore 11/13 và develop failed→13. | Drift 0 ở các DB tổng hợp sau khi lên 13. Storage tmpfs. Hai dump tổng hợp đã restore và xác minh SHA-256. | Compose QA chỉ chạy PostgreSQL. Lệnh migrate do harness riêng chạy với đích disposable. Không dùng QA làm DB đích. |
| DB dùng chung/staging theo develop, nếu có. TV1 xác nhận môi trường và owner | **UNKNOWN_LINEAGE**. Nhánh develop có 13 file, số file Git không xác nhận migration đã áp dụng. Version, tên/checksum, trạng thái failed chưa có bằng chứng DB thực. | Catalog, volume, backup và restore UNKNOWN. | Đường đi và trigger UNKNOWN. Chờ inventory, metadata chỉ đọc và migration owner phê duyệt. |
| DB ứng với main/production, nếu có. Release owner và DB owner cần xác nhận | **UNKNOWN_LINEAGE**. Nhánh main có 10 file. Tiền tố 10 nâng lên 13 đã qua QA tổng hợp. Version và số migration thực UNKNOWN. | Catalog, storage và backup/restore thực UNKNOWN. | Config nền tảng và migration automation UNKNOWN. Chỉ dùng đường 10→13 khi lineage thực khớp và đã duyệt. |
| DB của contributor Social/API/Mobile, nếu dùng để rollout. Owner từng môi trường cần xác nhận | **UNKNOWN_LINEAGE**. Không truy cập DB contributor. Social Git có 15 file, xóa 25/11 và giữ bản đầy đủ 26/11. | Catalog, version, storage, backup và record failed thực UNKNOWN. | Chưa có đường quay về canonical từ chuỗi đã đổi ID/checksum. Chờ xác nhận owner, kiểm catalog và quy trình riêng. |
| Original develop với 26/11 failed. Fixture QA tổng hợp | **INCOMPATIBLE_LINEAGE** với deploy trực tiếp. Prisma P3018/SQLSTATE 42710, sau đó deploy báo P3009. Fixture có 10 finished và 1 failed (0 bước). | Catalog trước resolve khớp đúng tiền tố 10. Fixture tổng hợp và log còn trong evidence. | Chỉ trên QA, Prisma resolve ghi rolled-back cho lần failed rồi deploy delta, đạt 13, drift 0 và giữ dữ liệu fixture. DB owner cần duyệt riêng trước mọi thao tác ở môi trường thực. |

Merge Git vào develop không phải lệnh chuyển DB. Repository owner cần xác nhận tác động của tích hợp ngoài GitHub trước publication. Xem [CI/CD](MERGE01B_CICD_DEPLOYMENT_RISK.md).

## Migration đã áp dụng ở demo

Đọc metadata trong `BEGIN READ ONLY`. Trích schema-only để đối chiếu với dump tổng hợp 11 migration đã có. Sau khi bỏ phần đầu do công cụ sinh, cấu hình phiên, quyền/owner không xuất và thông tin tạo schema `public`, 164 khối DDL trùng nhau, SHA-256 chuẩn hóa `ec75349c2225c094a7bfe5d2cfb97544162a9d4688f04a381c4bc9e28ee42ad3`. Catalog có 38 bảng, 55 index, 53 foreign key và 16 enum ngoài bảng theo dõi. So sánh xác minh cấu trúc schema trong phạm vi này. Vai trò, quyền, dữ liệu người dùng và khả năng restore demo thực chưa được xác minh.

| Migration | SHA-256 từ bản ghi Prisma |
| --- | --- |
| 20261030210412_create_user | `7e54fbffbee6d9a261a9b42b54676b464d8096531f99f8083e6d95ce0784fe99` |
| 20261102090731_create_goal | `e5f2803d5ab17945b31d797f053572bfdd2ddd1cd82463a1a2b3315c2fda8cec` |
| 20261110120806_create_milestone | `a330ccd0d5c46fec61e0e842fc3447b2de06ee4b6d318c468462a5053087c27c` |
| 20261112132846_add_milestone_deleted_at | `22daaa114c5bc8bdd91a7236754fef0b2428f98cf3276bb7a1ddaae674b17154` |
| 20261113042238_create_quest | `f9fe0e834e0748132957ba2f96c08f431c4f6ad6ad4298dd38702deebef03af8` |
| 20261113062230_add_quest_deleted_at | `f162c989a773c0842a483ef51bbe40dced16c4a9657096cb1a4b5165229e6b3b` |
| 20261113064132_add_delete_at_quest | `b914e8406efdf0475718430a3082b9ca0d58b88864d2878bb4e153bb3cd8e546` |
| 20261113111525_add_quest_is_pinned | `47adc76f9266f4234366d43b3398d06e5921fff01fc8c59c3355c8a2e06f1472` |
| 20261115085330_add_quest_fields | `936236a54df2f4fe6f0c1f33dc5613aeefba8d806cbcbb57d2df659682427a26` |
| 20261125054500_add_auth_user_schedule_today | `0846e7b90e8032b9e9f679c1ce3e04f729c69b445f8c84f1aed841d43d5cff11` |
| 20261126093728_init_all_remaining_modules | `2687e4a0b3fd2811310b0b7a7180f3d18f10182f823692b52c45f667a625eb64` |

Hai migration 28/11 chưa áp dụng trên demo. Bản canonical gồm `20261128115514_add_auth_profile_settings_fields` và `20261128120741_add_session_metadata`. Danh sách và checksum của 10 file main LF, 13 file candidate, 13 file develop nguyên và 15 file Social nằm trong [ma trận checksum đã kiểm](D:/Development/LifeQuest_Backups/MERGE01_20261130/database-qa-run2/checksums.json). SHA-256 thay đổi theo LF/CRLF. Các ca portability đã xác minh SQL tương đương và lưu nguyên checksum prefix đã ghi. [Kết quả QA](MERGE01_DATABASE_UPGRADE_AND_RESTORE_QA.md)

## Điều kiện xử lý migration lỗi

Original develop tạo lại `ScheduleType`, `ExecutionStatus`, bảng Auth/Profile/Settings/Gamification/Session và phần schedule/execution, index và khóa ngoại đã có từ 25/11. Lỗi đầu tiên là enum `ScheduleType` đã tồn tại. Canonical giữ 25/11 và dùng delta 26/11 đúng checksum demo. `be_api_social@632a034` kế thừa `9f29c56` xóa file 25/11, giữ bản 26/11 đầy đủ và có ba migration riêng. Nhập cách đó làm lệch chuỗi đã áp dụng của demo và không nằm trong kế hoạch MERGE-01B.

Chỉ xem xét thao tác phục hồi ở một cổng vận hành riêng nếu cùng DB identity đã xác nhận, đúng 10 tên/checksum prefix, đúng bản failed 26/11 của SQL develop với 0 bước, chưa rolled back, catalog trùng tiền tố và không có DDL partial hoặc migration lỗi khác. Cần backup có khả năng khôi phục được xác nhận, cửa sổ vận hành và đồng ý bằng văn bản của DB owner. Nếu có checksum khác, SQL đầy đủ đã áp dụng, thiếu/mất ID hoặc catalog lệch thì dừng và phân tích riêng. MERGE-01B chỉ đọc dữ liệu metadata của demo và không thao tác migrate/resolve trên DB persistent.
