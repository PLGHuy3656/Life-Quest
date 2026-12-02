# INT-00R.2c — Kiểm toán Media contributor

Primary source `integration/full-stack-sync` tại `6c80b532a48311a1c8bf40ad4d7782dbcd64bba3`. Develop `36117e8a570e2b142d8fd5abbb4df89be3b4ac8b`. Các thay đổi local INT-01B.2 và stash `int01a-pre-sync-wip-int02e` được lưu vào snapshot riêng trước khi sửa. Snapshot chạy kiểm SHA-256 cho 337 tệp. Một mục bị loại bởi bộ lọc dữ liệu nhạy cảm, xem exclusions.json trong thư mục backup.

| Nguồn | Tác giả và đối chiếu | Quyết định |
|---|---|---|
| `be_api_social@632a0343ae570e856f6fe8c60bb050a5c829e630` | VKhamNguyen. Commit `7cdcc43512e417b2e5a262852233359d76f67534` thêm Media local/cloud, tên tệp UUID, chia thư mục, metadata, upload multipart, realtime và Duo Proof. | Port quy trình local theo UUID, metadata Prisma và phân mục bằng storage key. Thay public URL, middleware MIME-only và cloud fallback bằng kiểm quyền, giới hạn body và decode thật. |
| `6bb3d4b685ef2cc165a6bc1a417cdb674d5c707d` | VKhamNguyen. Có Media API, ProofCompletionModal và luồng Duo/Memories. | Giữ màn Profile, Task, Habit Detail đã duyệt. Dùng ý tưởng chọn tệp → upload có lỗi → xác nhận completion. API binary theo execution. |
| `9f29c563cfbde46c3748586c5b5ad408ad81e0cb` | VKhamNguyen. Reconcile migration cũ trên nhánh contributor. | Giữ lineage 13 migration đang chạy, dùng các model hiện có. |
| `api_fe_be@5e21e2aca4227abe97d5e1e0d91f4d23cb8ad6c6` | Huynh Van Kha. Có proof routes, raw upload, SocialPostMedia migration và một ảnh nằm trong tree. | Đối chiếu contract proof và giữ ancestry. Không sao chép tệp ảnh, migration Social hoặc mount uploads. |
| `feature/friends-and-social@20a9b595186e5ec0d2f45ac34fe2be66152fbf60`, `feature/mobile-ui@6f06cd680a6e2be84151b2d225b131bdd6c11d20` | VKhamNguyen và LGH206. Social/access UI và người dùng mobile. | Giữ policy Friends/block đã tích hợp. Mobile, attachment và UI ngoài phạm vi tiếp tục chờ. |

Cơ sở đối chiếu UX từ FE-18D, Work/Habit Detail hiện tại, [SRS compliance matrix](INT00R_SRS_COMPLIANCE_MATRIX.md) và [Social UI comparison](LIFEQUEST_SOCIAL_UI_COMPARISON.md). Một SRS được duyệt độc lập vẫn chưa xác minh theo hồ sơ hiện có. Task/Habit proof bắt buộc theo quyết định của chủ dự án trong INT-00R.2c. Đây là port chọn lọc ở source, ancestry nhánh gốc còn riêng.
