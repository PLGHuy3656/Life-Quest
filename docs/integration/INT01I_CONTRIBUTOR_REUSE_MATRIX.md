# INT-01I — Ma trận Tái sử dụng Nguồn Đóng góp (Contributor Reuse Matrix)

- **Nhánh làm việc:** `integration/social-collaboration` (tách từ `origin/develop` @ `d6f136d69bba770719d7735a37763d811b3a13a5`)
- **Mốc chuẩn Migration:** `18` migrations chuẩn từ `MERGE-03` được giữ nguyên vẹn từng byte.

| Nguồn / Nhánh | Commit SHA | Đã có trong `develop`? | Thành phần tái sử dụng | Thành phần loại trừ / không kích hoạt |
|---|---|---|---|---|
| `origin/be_api_social` (TV3) | `632a0343ae570e856f6fe8c60bb050a5c829e630` | **Có (`is-ancestor = True`)** | Mô hình `Conversation`, `Message`, `MessageType` (`PROOF_SHARE`, `QUEST_INVITE`, `CHALLENGE`, `STREAK_NOTICE`, `TASK_COLLAB_INVITE`, `HABIT_DUEL_INVITE`, `DUEL_RESULT`, `SHARED_COMPLETED_ACTIVITY`), `LOCAL_PRIVATE_V1` Media ACL. | Các nhánh AI/Duo cũ chưa kiểm duyệt. |
| `origin/feature/streaks-duos-challenges` | `2f783858e5f59b12017f45d94e1c57e13cc6753f` | Mã mô-đun cốt lõi (`duos`, `challenges`, `streaks`, `Prisma` models) đã có sẵn trong `develop` | Tái sử dụng trực tiếp các bảng `Challenge`, `ChallengeMember`, `Duo`, `DuoMember`, `Streak`, `StreakRule` và `eventBus` hiện hữu trong `backend/src/modules/`. | Không merge đè lịch sử `feature/tv4-mascot-fox-v2` cũ hay ghi đè auth/schema MERGE-03. |
| `origin/feat/duo-social-audio` | `57a72e3525c08ae8b62f8e8e1088d83e6785291b` | **Không (`DEFERRED`)** | Không lấy logic đặt cược Coin hoặc âm thanh chime. | **Cấm kích hoạt:** Duo Coin Wager / cược xu / escrow / chuyển xu tự động / audio chime. |
| Frontend `front-end/src/features/collaboration/` (TV4) | Có sẵn trong `develop` | **Có** | Tái sử dụng `TaskShareCollabSheet`, `Collaboration.module.css`, `ChatTimeline`, `LiveConversationDetailsPanel`, `FloatingChatWindow`, thiết kế Warm Companion. | Loại bỏ `"Mô phỏng cục bộ"` và lỗi `"Không tìm thấy Chuỗi đồng hành cho hội thoại này."` trên luồng live; thay bằng PostgreSQL API thật. |
