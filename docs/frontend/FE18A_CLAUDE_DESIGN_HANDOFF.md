# LIFEQUEST — FE-18A: CLAUDE DESIGN HANDOFF (FE-18B SCOPE)

**Date:** 2026-11-28  
**Design System Baseline:** Warm Companion / Adventure Journal (`#F5F3EE` canvas, `#FBF7EF` toolbar/paper, `#FFFFFF` cards, `#16324A` navy ink, `#F26B3A` Fox coral, `#168C78` emerald, `#D99B1E` gold, Plus Jakarta Sans).  
**Constraint:** Reuse approved Header, Friends (`FE-16`), Notifications (`FE-17`), and Messenger (`FE-06A`) patterns. **Do NOT add a new top-level nav tab.** Do NOT design Coin wagering or punitive penalties.

---

## Board 1: `C18-S1` — Challenges Hub (`/challenges` & `/challenges/duos`)
- **Entry Points:** Work/Quests shortcut pill, Friends Hub `Mời Thử thách`, Profile `Thử thách`, Messenger Challenge card, Notifications Center.
- **Required Elements:**
  - 2-row Header (`Thử thách & Chuỗi nhóm`, `DEMO · Xem trước cục bộ` pill, primary CTA `+ Tạo thử thách`) + Unified `#FBF7EF` Toolbar (segmented capsule `Đang diễn ra` | `Lời mời (N)` | `Duo đồng hành` | `Lịch sử`).
  - **Duo Card:** Side-by-side avatars, Duo Streak flame pill (`12 ngày`), daily qualification checkmarks (`Bạn ✓` / `Gia Huy · Chờ`), CTA `Xem chi tiết`.
  - **Group Challenge Card:** Title, mode pill (`Nhóm · 4 người`), objective & remaining days, aggregate progress bar (`72%`), subtle Group Streak badge, CTA `Xem chi tiết`.
  - **Invitation Card:** Inviter avatar + challenge summary + `Chấp nhận` (emerald) + `Từ chối` (secondary).
- **Responsive:** Desktop 3-col / 2-col grid; Tablet 2-col; Mobile 1-col (`>= 44px` buttons).

## Board 2: `C18-S2` — Create Duo / Group Challenge Wizard (Modal / Mobile Bottom Sheet)
- **Entry Points:** `+ Tạo thử thách` on `/challenges`, Friend card `Mời Thử thách`, Messenger 1:1 / Group header action.
- **Required Elements:**
  - Step/section 1: Mode selector (`Duo đồng hành (2 người)` vs `Thử thách 1v1` vs `Thử thách Nhóm (3+)`).
  - Step/section 2: Participant picker (Friends list + optional Group Chat members; blocked users excluded; clear note that joining does not auto-friend).
  - Step/section 3: Objective (`conditionType`: Số nhiệm vụ / Số phút tập trung / Số ngày giữ chuỗi), target value, duration (`startAt` → `endAt`), optional non-punitive milestone badge preview.
  - Primary CTA `Gửi lời mời thử thách (Xem trước cục bộ)`.
- **Responsive:** Centered `520px` modal on Desktop/Tablet; Bottom Sheet with drag handle & safe-area inset on Mobile (`<= 767px`).

## Board 3: `C18-S3` — Challenge Detail, Comparison, Leaderboard & Streak Stage (`/challenges/:challengeId`)
- **Entry Points:** Clicking any Challenge card in `/challenges`, Messenger `ChatTimeline` card, or Notification item.
- **Required Elements:**
  - Header: Back link, Challenge Title, Status pill (`Đang diễn ra` / `Sắp bắt đầu` / `Đã kết thúc`), `Mở phòng chat` shortcut (if linked), Organizer `⋯` menu (`Mời thêm`, `Rời thử thách`, `Hủy thử thách`).
  - **Duo 1v1 Comparison View** (for 2-person challenges): Split progress bars (You vs Partner), daily check-in dots, aggregate count only (zero private task leakage).
  - **Group Leaderboard & Contributions** (for 3+ participants): Ranked list (`#1`, `#2`, `#3`...), aggregate progress bars, clickable avatars → `/profile/:slug`.
  - **Group / Duo Streak & Fox V2 Card:** Displays current streak state (`ACTIVE`, `AT_RISK`, `BROKEN`, `MILESTONE_REACHED`) with Fox V2 stage (3D `FoxCompanionView` on single-WebGL safe route or `FoxStage` fallback) + demo reaction preview triggers (`Giữ lửa`, `Mất chuỗi`, `Chiến thắng`) mapped to verified G1/G3 clips.

## Board 4: `C18-S4` — Challenge Result Summary (Win / Lose / Draw) & Messenger Inline Card Upgrade
- **Entry Points:** Completed challenge in `/challenges/:id` + embedded `ChatTimeline` cards in `/messages`.
- **Required Elements:**
  - **Result Banner/Modal:** Encouraging Win (`challenge_win`), Draw (`challenge_draw`), or Lose (`challenge_lose` — warm, never shaming) summary; displays server reward placeholder (`Chờ đồng bộ phần thưởng từ Backend` — never fabricates Coins/XP); CTA `Tạo thử thách mới`.
  - **Upgraded Messenger Inline Challenge Card (`ChatTimeline.tsx`):** Clickable card opening `/challenges/:id`, inline `Chấp nhận` / `Từ chối` for pending invites, and live Group/Duo Streak pill in `ConversationDetailsPanel.tsx`.
  - **Edge States:** Loading skeletons, Empty hub (Fox camp `FoxStage`), Cancelled/Expired banner, `PERMISSION_REVOKED` (after leaving/removal), Offline/Error alert.
