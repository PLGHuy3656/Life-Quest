# INT-01H Achievement Evaluation Report

**Checkpoint:** `INT-01H`  
**Source:** `backend/src/modules/achievements/achievementsCatalogSeed.js`, `backend/src/modules/achievements/achievementsService.js`, `front-end/src/features/profile/LiveAchievementsPanel.tsx`

## 1. Real PostgreSQL-Backed Achievement Catalog (10 Definitions)

| Code | Name | Metric Source (PostgreSQL) | Target | Reward Policy |
| :--- | :--- | :--- | :---: | :--- |
| `FIRST_TASK_COMPLETED` | Bước chân đầu tiên | `QuestExecution` (`COMPLETED`) | 1 | `0 XP / 0 Coin` |
| `TASK_FINISHER_5` | Người hoàn thành bền bỉ | `QuestExecution` (`COMPLETED`) | 5 | `0 XP / 0 Coin` |
| `HABIT_CONSISTENCY_3` | Nhịp điệu thói quen | Recurring `QuestExecution` (`COMPLETED`) | 3 | `0 XP / 0 Coin` |
| `QUEST_VOYAGER_1` | Chinh phục Quest | `Goal` (`COMPLETED`) | 1 | `0 XP / 0 Coin` |
| `STREAK_KEEPER_3` | Ngọn lửa 3 ngày | `Streak.longestCount` | 3 | `0 XP / 0 Coin` |
| `STREAK_MASTER_7` | Chiến binh tuần lễ | `Streak.longestCount` | 7 | `0 XP / 0 Coin` |
| `SOCIAL_STREAK_ACTIVE` | Chuỗi đồng hành | `ConversationStreak` (`ACTIVE`) | 1 | `0 XP / 0 Coin` |
| `COMPANION_PARTICIPANT` | Bạn đồng hành đích thực | `ActivityCollaborationParticipant` + `ChallengeMember` | 1 | `0 XP / 0 Coin` |
| `FOX_STYLIST_1` | Nhà tạo mẫu Fox | `UserInventory` count | 1 | `0 XP / 0 Coin` |
| `PROOF_PHOTOGRAPHER_3` | Người lưu giữ khoảnh khắc | `QuestProof` (`COMPLETED`, non-deleted) | 3 | `0 XP / 0 Coin` |

## 2. Backfill & Idempotency Policy

- **No Silent Retroactive Currency Inflation:** All 10 default definitions are configured with `rewardXp: 0, rewardCoin: 0`. Opening `/profile` -> **Huy hiệu** (`GET /api/v1/achievements/me`) synchronizes progress and unlocked badges from existing historical PostgreSQL activity without awarding retroactive XP or Coins.
- **At-Most-Once Guarantee:** Unlocks run inside `prisma.$transaction` under `acquireUserEconomyLock(tx, userId)` with `@@unique([userId, achievementId])`. If any future achievement carries an approved `rewardXp > 0` or `rewardCoin > 0`, deterministic `idempotencyKey = achievement_reward:<userId>:<code>` guarantees at-most-once payout.
- **Events:** Emits `ACHIEVEMENT_UNLOCKED` (`achievement.unlocked`) after commit and persists a Notification V1 entry.
