# LIFEQUEST — FE-17A: NOTIFICATION EVENT & CROSS-MODULE NAVIGATION MATRIX

**Date:** 2026-11-28  
**Backend Reference (READ-ONLY):** `D:\Development\LifeQuest_Integration\backend\src\common\events\registerNotificationListeners.js` & `INT02D_NOTIFICATION_API_AND_EVENT_MAPPING.md`

---

## 1. Event Coverage by Category (Backend-Supported vs. UI-Only Proposed)

| Category | Event | Backend `EVENT_TYPES` Support | Frontend UI Status (`fix/FE`) | Destination Route | Destination Status & Safe Fallback |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A. TASK / HABIT** | Upcoming deadline | **MISSING** (Fox `deadlineMonitor.ts` is client-only) | **MISSING** (in Center) | `/work/tasks/:taskId` | **SUPPORTED** (fallback `/work/tasks` if task deleted) |
| **A. TASK / HABIT** | Overdue task | **MISSING** | **MISSING** | `/work/tasks/:taskId` | **SUPPORTED** (fallback `/work/tasks`) |
| **A. TASK / HABIT** | Reminder / Poke | **`social.poke`** (**EXISTS**) | **MISSING** | `/work` | **SUPPORTED** |
| **A. TASK / HABIT** | Habit reminder | **MISSING** | **MISSING** | `/work/habits` | **SUPPORTED** |
| **B. QUEST / REWARDS** | Quest progress | **MISSING** | **MISSING** | `/work/quests/:questId` | **SUPPORTED** (fallback `/work/quests`) |
| **B. QUEST / REWARDS** | Quest completed | **MISSING** | **MISSING** | `/work/quests/:questId` | **SUPPORTED** (fallback `/work/quests`) |
| **B. QUEST / REWARDS** | XP received | **MISSING** | **MISSING** | `/profile` | **SUPPORTED** |
| **B. QUEST / REWARDS** | Coins received | **MISSING** | **MISSING** | `/shop/wallet` | **SUPPORTED** |
| **B. QUEST / REWARDS** | Achievement unlocked | **MISSING** | **MISSING** | `/profile` (Huy hiệu tab) | **SUPPORTED** |
| **C. FRIENDS** | Incoming friend request | **`friend.request`** (**EXISTS**) | **MOCK** (`DashboardSheets`) | `/friends/requests` | **SUPPORTED** (plus inline `Chấp nhận` / `Từ chối` in preview) |
| **C. FRIENDS** | Friend request accepted | **`friend.accepted`** (**EXISTS**) | **MISSING** | `/profile/:slug` | **SUPPORTED** (neutral notice if later blocked/unfriended) |
| **C. FRIENDS** | Request action result | UI-only local toast/item | **MOCK** (`friendsStore`) | `/friends` | **SUPPORTED** |
| **D. MESSENGER** | Personal message | **MISSING** (Messenger API pending) | **MOCK** (`messengerStore` badge only) | `/messages?conv=:id` | **SUPPORTED** (preview conversation) |
| **D. MESSENGER** | Group message | **MISSING** | **MOCK** (`messengerStore` badge only) | `/messages?conv=:id` | **SUPPORTED** (preview group conversation) |
| **D. MESSENGER** | Mention (`@you`) | **MISSING** | **MISSING** | `/messages?conv=:id` | **PREVIEW_ONLY** (honest pending label) |
| **E. SOCIAL / MOMENTS** | Like / Reaction | **`social.reaction`** (**EXISTS**) | **MISSING** | `/?moment=:postId` | **PREVIEW_ONLY** (Social feed on `/` is preview; safe fallback notice if post deleted) |
| **E. SOCIAL / MOMENTS** | Comment | **`social.comment`** (**EXISTS**) | **MISSING** | `/?moment=:postId` | **PREVIEW_ONLY** (opens Social feed / Comments modal in future integration) |
| **E. SOCIAL / MOMENTS** | Shared Moment activity | **MISSING** | **MISSING** | `/album` or `/profile/:slug` | **PREVIEW_ONLY** (must never expose `PRIVATE` photos) |
| **F. CHALLENGES** | Duo invitation | **`duo.invite`** (**EXISTS**) | **MISSING** | `null` (FE-18 pending) | **PREVIEW_ONLY** (opens honest FE-18 preview sheet; no broken link) |
| **F. CHALLENGES** | Group / Challenge invitation | **`challenge.invite`** (**EXISTS**) | **MISSING** | `null` (FE-18 pending) | **PREVIEW_ONLY** (honest FE-18 preview sheet) |
| **F. CHALLENGES** | Invitation accepted/declined | **`duo.accepted`** (**EXISTS**; declined missing) | **MISSING** | `null` (FE-18 pending) | **PREVIEW_ONLY** (honest FE-18 preview sheet) |
| **F. CHALLENGES** | Progress update | **MISSING** | **MISSING** | `/work/quests` | **PREVIEW_ONLY** |
| **F. CHALLENGES** | Challenge result & reward | **`challenge.completed`** (**EXISTS**) | **MISSING** | `/shop/wallet` or FE-18 sheet | **PREVIEW_ONLY** (never fabricates Coin/XP payouts) |
| **G. FOX / STREAK** | Streak milestone | **`streak.milestone`** (**EXISTS**) | **MISSING** | `/work/habits` or `/` | **SUPPORTED** |
| **G. FOX / STREAK** | Streak at risk | **`streak.at_risk`** (**EXISTS**) | **MISSING** | `/work/habits` or `/` | **SUPPORTED** |
| **G. FOX / STREAK** | Streak frozen / lost / Duo streak lost | **`streak.frozen`**, **`streak.lost`**, **`duo.streak_lost`** (**EXISTS**) | **MISSING** | `/work/habits` | **SUPPORTED** |
| **G. FOX / STREAK** | Fox contextual reminder | UI-only (`foxDialogueBus`) | **IMPLEMENTED** (speech bubble only) | `/` | **SUPPORTED** |
| **H. SYSTEM** | Account security | **MISSING** | **MISSING** | `/settings` | **SUPPORTED** |
| **H. SYSTEM** | System notification | **MISSING** | **MISSING** | `/settings` or inline modal | **SUPPORTED** |

---

## 2. Backend Summary (Verified Read-Only)

- **Existing Backend REST Endpoints (`LifeQuest_Integration`):**
  - `GET /api/v1/notifications?page=&limit=&unreadOnly=`
  - `POST /api/v1/notifications/:notificationId/read`
  - `POST /api/v1/notifications/read-all`
  - `GET /api/v1/notifications/settings` & `PATCH /api/v1/notifications/settings` (`{ notificationEnabled }`)
  - `POST /api/v1/devices` & `DELETE /api/v1/devices/:deviceId` (push device registration — not invoked by Web UI)
- **Total Verified Backend Event Types:** **14** (`friend.request`, `friend.accepted`, `social.poke`, `social.reaction`, `social.comment`, `duo.invite`, `duo.accepted`, `duo.streak_lost`, `streak.milestone`, `streak.at_risk`, `streak.frozen`, `streak.lost`, `challenge.invite`, `challenge.completed`).
- **Strictly UI-Only Proposed Event Types (until Backend adds publishers):** Task/Habit deadlines & reminders, Quest progress/completion, XP/Coin/Achievement notifications, Messenger message/mention notifications, Shared Moment album notifications, Challenge progress/decline, Account security & System alerts.
