# LIFEQUEST — FE-18B: DUO / GROUP CHALLENGES & STREAK DESIGN HANDOFF

**Date:** 2026-11-28  
**Phase:** `FE-18B` (STRICT DESIGN-ONLY — Zero React/Backend/Prisma/Docker/Gate I/Git edits)  
**Approved Audit Baseline:** `FE-18A` (`FE18A_CHALLENGES_AUDIT.md`, `FE18A_CHALLENGE_SCREEN_MATRIX.md`, `FE18A_CHALLENGE_INTERACTION_MATRIX.md`, `FE18A_STREAK_AND_FOX_MATRIX.md`, `FE18A_CLAUDE_DESIGN_HANDOFF.md`)  
**External Claude Design Index (`https://claude.ai/artifact/CK868s2E91d2Qv4dyZSNTQ`):** External cloud artifact — not directly editable from this local workspace (recorded honestly as `UNVERIFIED / EXTERNAL`). Local interactive visual boards are provided in `docs/frontend/FE18B_CHALLENGES_DESIGN_BOARDS.html` ready for sync to the Claude Design Index.

---

## 1. Visual System & Architecture Lock

- **Identity:** LifeQuest Cozy Adventure (friendly, encouraging, warm — **never** esports/aggressive/punitive).
- **Palette:** Canvas `#F5F3EE`, Paper/Toolbar `#FBF7EF`, Surface `#FFFFFF`, Navy Ink `#16324A`, Fox Coral `#F26B3A`, Emerald Teal `#168C78`, Coin Gold `#D99B1E`.
- **Typography:** `Plus Jakarta Sans` (headings `800`, labels `700`, body `500–600`).
- **Approved Hybrid Routes (NO new top-level nav tab):**
  - `/challenges` — Challenges Hub (`C18-S1`)
  - `/challenges/duos` — Cooperative & 1v1 Duo view (`C18-S1` mode)
  - `/challenges/:challengeId` — Challenge Detail (`C18-S3` + `C18-S4` result view)
- **Entry Points:** Messenger 1:1 & Group, Friends Hub (`Mời Thử thách`), Friend Profile (`Thử thách`), Notifications Center, Work/Quests shortcut pill.
- **No Coin Wagering / No Punitive Penalties:** Strictly forbidden.

---

## 2. Primary Design Boards (`C18-S1` → `C18-S4`)

### Board 1: `C18-S1` — Challenges Hub (`/challenges`, `/challenges/duos`)
- **Header Row 1:** Title `Thử thách & Đồng hành`, subtle `DEMO · Xem trước cục bộ` pill, primary coral CTA `+ Tạo thử thách`.
- **Unified `#FBF7EF` Toolbar Row 2:**
  - Dark-navy segmented capsule: `Đang diễn ra (N)` | `Lời mời (badge)` | `Duo đồng hành` | `Lịch sử`
  - Mode filter chips: `Tất cả`, `Duo Đồng hành (Hợp tác)`, `Duo 1v1 (Thi đua)`, `Thử thách Nhóm`
  - Inline search input (`Tìm thử thách hoặc người tham gia...`)
- **Card Types (clear visual distinction):**
  1. **Cooperative Duo Card (`Duo Đồng hành` — Backend `duos`):** Dual overlapping avatars, emerald `Hợp tác` pill, shared Duo Streak flame (`🔥 12 ngày`), daily qualification pills (`Bạn ✓`, `Gia Huy · Chờ`), CTA `Xem chi tiết`.
  2. **Competitive Duo 1v1 Card (`Duo 1v1` — Backend 2-person `challenges`):** Coral `1v1 Thi đua` pill, split mini progress bars (You vs Opponent), remaining days countdown, CTA `So sánh & Chi tiết`.
  3. **Group Challenge Card (`Thử thách Nhóm` — Backend 3+ `challenges`):** Navy `Nhóm · 4 người` pill, aggregate team progress bar (`72%`), optional provisional Group Streak flame (`🔥 5 ngày · Tạm tính`), CTA `Xem bảng xếp hạng`.
  4. **Pending Invitation Card:** Inviter avatar + mode pill + objective + duration + `Chấp nhận` (emerald) & `Từ chối` (secondary).
  5. **History Card (`Đã hoàn thành / Đã hủy / Hết hạn`):** Neutral muted header, outcome chip (`Chiến thắng`, `Hòa`, `Hoàn thành`, `Đã hủy`), CTA `Xem tổng kết`.
- **Responsive:**
  - `1440px`: 3-col cards (`max-width: 1120px`, Fox-free workspace)
  - `834px`: 2-col cards, scrollable chip rail
  - `390px / 375px`: 1-col stack, `>= 44px` touch targets, 0 horizontal overflow.

### Board 2: `C18-S2` — 5-Step Create / Invite Wizard
- **Presentation:** Centered modal (`max-width: 560px`) on Desktop/Tablet; Full-height Bottom Sheet (`border-radius: 22px 22px 0 0` + safe-area) on Mobile (`<= 767px`).
- **5 Steps (with horizontal progress stepper + Back/Next + validation):**
  - **Step 1 — Chọn loại thử thách (`Challenge Type`):**
    - `Duo Đồng hành (Hợp tác)` — 2 người giữ chuỗi cùng nhau (Backend `POST /api/v1/duos`)
    - `Duo 1v1 (Thi đua)` — 2 người cùng mục tiêu so điểm (Backend `POST /api/v1/challenges`)
    - `Thử thách Nhóm (3+)` — nhóm cùng hoàn thành & bảng xếp hạng (Backend `POST /api/v1/challenges`)
    - *(No Coin wagering option anywhere.)*
  - **Step 2 — Chọn người tham gia (`Participants`):**
    - Eligible **Friend Picker** (from `useFriendsStore`, strictly excluding `BLOCKED` users) + **Group Chat Member Picker** (from `useMessengerStore` `GROUP` conversations — selecting a chat group pre-loads members without locking the group 1:1 to this challenge).
    - Clear privacy note: *"Thành viên cùng thử thách không tự động trở thành Bạn bè."*
    - Validation: Duo requires exactly `1` partner; Group requires `>= 2` invited peers (no invented arbitrary cap beyond Backend contract).
  - **Step 3 — Chọn mục tiêu (`Objective`):**
    - Title (`max 200` chars per `challengesValidation.js`), optional description (`max 2000`), `conditionType` selector (`Hoàn thành số nhiệm vụ`, `Phút tập trung`, `Số ngày giữ chuỗi`), numeric target value.
  - **Step 4 — Thiết lập thời gian (`Duration`):**
    - Preset chips (`7 ngày`, `14 ngày`, `30 ngày`, `Tùy chỉnh`) + `startAt` & `endAt` date inputs (validates `endAt > startAt` matching Backend Joi rule).
  - **Step 5 — Xem lại & Gửi lời mời (`Review & Invite`):**
    - Live **Messenger Invitation Card Preview** showing how the invite will appear, provisional streak notice, inline error state, and CTA `Gửi lời mời (Xem trước cục bộ)`.

### Board 3: `C18-S3` — Challenge Detail (`/challenges/:challengeId`)
- **Layout:** `1440px` 2-column (Left 65%: Header, Progress, Comparison/Leaderboard, Activity Feed; Right 35%: Streak Card + Fox V2 Stage + Participants). Stacked 1-column on Tablet (`834px`) & Mobile (`390px/375px`).
- **Required Modules:**
  1. **Detail Header:** Back to `/challenges`, title, status pill (`Đang diễn ra` / `Sắp bắt đầu` / `Đã kết thúc`), `Mở phòng chat` shortcut (only if `conversationId` linked), Role-aware `⋯` menu (Organizer: `Mời thêm`, `Hủy thử thách`; Member: `Rời thử thách`).
  2. **Duo 1v1 Comparison Card** (2-person) OR **Group Leaderboard & Aggregate Contributions** (3+): Displays **aggregate numeric progress only** (e.g., `6/7 ngày`, `140/180 phút`) — **never** leaks private Task titles or `PRIVATE` evidence photos. Clicking any participant opens `/profile/:slug` with privacy projection intact.
  3. **Group / Duo Streak Card:** Shows flame state (`NOT_STARTED`, `ACTIVE`, `MAINTAINED_TODAY`, `AT_RISK`, `BROKEN`, `MILESTONE_REACHED`) + `PRODUCT RULE — PROVISIONAL` tooltip/badge.
  4. **Fox V2 Animation Stage:** Single-WebGL safe 3D `FoxCompanionView` (with `FoxStage` fallback) triggering the exact 14 verified Gate I/G1/G3 events + reduced-motion static alternative.
  5. **Challenge Activity Feed:** Aggregate milestones only (`Gia Bảo vừa hoàn thành mục tiêu hôm nay`, `Cả nhóm đạt mốc 5 ngày liên tiếp!`).

### Board 4: `C18-S4` — Results Summary & Messenger Inline Cards
- **Win / Lose / Draw / Group Completed Summary:**
  - Warm celebratory header (`Chiến thắng rực rỡ!`, `Cùng về đích!`, `Hòa đầy nỗ lực!`, `Hành trình đáng tự hào!` — never shaming on loss).
  - Final Duo comparison or Group podium (`#1`, `#2`, `#3`) + member contribution bars.
  - Reward section: **Strictly displays Backend-authoritative placeholder** (`Phần thưởng XP/Xu sẽ đồng bộ từ máy chủ Backend`) — zero client-fabricated Coins/XP.
- **Upgraded Messenger Cards (`ChatTimeline.tsx` & `ConversationDetailsPanel.tsx` — incremental upgrade only, NO full Messenger redesign):**
  1. **Challenge Invitation Card:** Mode pill, title, objective, duration, inline `Chấp nhận` (emerald) + `Từ chối` (secondary) + `Xem chi tiết →`.
  2. **Active Progress Card:** Aggregate bar + Group/Duo Streak flame chip + clickable link to `/challenges/:challengeId`.
  3. **Streak Status Card (`ConversationDetailsPanel`):** Compact active/at-risk/broken streak pill + `PRODUCT RULE — PROVISIONAL` note + `Tạo thử thách mới` shortcut.
  4. **Challenge Completed System Message:** Compact centered pill (`Thử thách "Đọc 20 phút" đã kết thúc · Xem tổng kết →`).

---

## 3. Diagrams

### A. Group Chat / Challenge / Friendship Relationship Diagram
```mermaid
erDiagram
    MESSENGER_GROUP ||--o{ CHALLENGE : "spawns 0..N concurrent"
    CHALLENGE ||--|{ CHALLENGE_PARTICIPANT : "has 2..N"
    USER ||--o{ CHALLENGE_PARTICIPANT : "joins / invited"
    USER ||--o{ FRIENDSHIP : "separate from group membership"
    USER ||--o{ DUO_PAIR : "2-person cooperative streak"
```

### B. Streak State Diagram (`PRODUCT RULE — PROVISIONAL`)
> **PRODUCT RULE — PROVISIONAL (UI Preview Only — NOT Finalized Backend Rules):**
> Each member performs 1 qualifying activity/day (`Asia/Ho_Chi_Minh`); new joiners do not retroactively alter streak history; leaving does not rewrite history; Group Streak Freeze & Recovery are NOT supported in this UI baseline.

```mermaid
stateDiagram-v2
    [*] --> NOT_STARTED
    NOT_STARTED --> ACTIVE : All members qualify Day 1
    ACTIVE --> MAINTAINED_TODAY : Daily action completed
    MAINTAINED_TODAY --> MILESTONE_REACHED : Hits 3 / 7 / 14 / 30 days
    MILESTONE_REACHED --> ACTIVE : Next day begins
    ACTIVE --> AT_RISK : Evening cutoff approaching
    AT_RISK --> MAINTAINED_TODAY : Member qualifies in time
    AT_RISK --> BROKEN : Cutoff missed (resets to 0)
    BROKEN --> ACTIVE : Fresh Day 1 restart
```

---

## 4. Interaction-State & Privacy Matrices

| State | Visual Presentation | Accessibility & Recovery |
| :--- | :--- | :--- |
| `LOADING` | Shimmer skeleton cards (disabled under `prefers-reduced-motion`) | `aria-busy="true"` |
| `EMPTY` | Official Fox V2 `FoxStage` (`mood="camp"`) + `+ Tạo thử thách` CTA | Clear heading & CTA |
| `PENDING_INVITE` | Coral/emerald invitation card with `Chấp nhận` / `Từ chối` | Focus stays predictable; status announced via `role="status"` |
| `ERROR` / `OFFLINE` | Calm inline banner + `Thử lại` button | `role="alert"` / `role="status"` |
| `CANCELLED` / `EXPIRED` | Neutral muted banner (`Thử thách đã hủy / hết hạn`) | Disables join/accept buttons |
| `PERMISSION_REVOKED` | Neutral locked card when leaving/removed or blocked | Zero protected progress/media rendered |

### Privacy Rules Summary
1. `GROUP_MEMBER !== FRIEND` (never unlocks Friend-only Profile stats, Albums, or Moments).
2. `BLOCKED` users excluded from Friend/Group pickers and cannot view restricted details.
3. Aggregate progress only (`5/7 ngày`); private Task titles/notes/proof photos NEVER shown.
4. Shared challenge media requires explicit user consent.
5. Frontend hiding is UX only; Backend authorization remains authoritative.

---

## 5. Fox V2 Animation Trigger Mapping (14 Verified Gate I/G1/G3 Clips)

| Moment | Fox Event (`FoxEventMap.ts`) | Clip ID (`foxContract.ts`) | Reduced-Motion Static Alternative |
| :--- | :--- | :--- | :--- |
| Invitation received | `CHALLENGE_INVITED` | `challenge_invite` | Static Fox + warm smile badge |
| Invitation accepted | `CHALLENGE_ACCEPTED` | `challenge_accept` | Static Fox + proud badge |
| Countdown & Start | `CHALLENGE_STARTED` | `challenge_start` | `mood: proud` + numeric countdown text |
| Win (1v1 / #1) | `CHALLENGE_WON` | `challenge_win` | `mood: proud` + trophy badge |
| Lose (encouraging) | `CHALLENGE_LOST` | `challenge_lose` | `mood: sad` → encouraging caption |
| Draw | `CHALLENGE_DRAW` | `challenge_draw` | `mood: smile` + equal badge |
| Duo celebration | `DUO_CELEBRATION` | `duo_celebrate` / `duo_celebrate_mirror` | `mood: happy` |
| Group victory | `GROUP_VICTORY` | `group_victory` | `mood: happy` + team ribbon |
| Team encouragement | `TEAM_ENCOURAGEMENT` | `team_encourage` | `mood: smile` + heart chip |
| Active streak (flame) | `STREAK_UPDATED` | `streak_active` (loop) | Flame visible, no bounce |
| Group streak active | `GROUP_STREAK_ACTIVE` | `group_streak_active` | Instant `streak-on` + `mood: proud` |
| Streak milestone | `STREAK_MILESTONE` | `streak_cheer` | `mood: happy` + gold milestone pill |
| Streak lost (lightning) | `STREAK_LOST` | `streak_lost` | Flame fades gently + `mood: sad` |
| Group streak lost (smoke) | `GROUP_STREAK_LOST` | `group_streak_lost` | `streak-off` + `mood: sad` |

---

## 6. Notification Event Mapping & Mock/API Boundary

- **Backend-Verified Events (5):** `duo.invite`, `duo.accepted`, `duo.streak_lost`, `challenge.invite`, `challenge.completed` (routes safely to `/challenges/:id` or `/challenges/duos`).
- **UI-Only Proposed Events (`DEMO`):** `ui.challenge.declined`, `ui.challenge.starting_soon`, `ui.challenge.progress_milestone`, `ui.group_streak.at_risk`, `ui.group_streak.lost`.
- **Mock/API Separation:** All FE-18C preview objects carry `source: 'DEMO'` and `PRODUCT RULE — PROVISIONAL` markers until wired to `/api/v1/duos` and `/api/v1/challenges` in the Integration phase.
