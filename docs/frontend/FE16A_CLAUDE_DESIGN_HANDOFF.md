# LIFEQUEST — FE-16A: CLAUDE DESIGN HANDOFF (FE-16B SCOPE)

**Date:** 2026-11-28  
**Design System Baseline:** Warm Companion / Adventure Journal (`#F5F3EE` canvas, `#FBF7EF` paper card, `#16324A` navy ink, `#F26B3A` Fox coral accent, `#168C78` emerald accent, `#D99B1E` coin gold, Plus Jakarta Sans + Patrick Hand).  
**Constraint:** **DO NOT redesign** approved FE-13B Profile, FE-14B Album, FE-15 Experience Shop, or FE-06A Messenger. Only design the missing Friends & Friend Requests surfaces below so they plug seamlessly into the existing shell.

---

## 1. Visual Consistency Rules

- **Header & Toolbar Pattern:** Match the exact **2-row Header + Unified `#FBF7EF` Toolbar** used in `AlbumPage` (`/album`) and `ShopHubPage` (`/shop`):
  - **Row 1:** Page Title (`Bạn bè`) + concise subtitle/count on the left; primary shortcut CTA (`Tìm bạn mới` / `Quản lý chặn`) on the right.
  - **Row 2 (`#FBF7EF` rounded `18px` bar):** Segmented dark-navy capsule (`modeCapsule`) for the 3 sub-routes: `Bạn bè (12)` | `Lời mời (2)` | `Gợi ý` + vertical divider + inline search pill (`Tìm theo tên hoặc @handle...`).
- **No New Top-Level Nav Tab:** Entry is via Own Profile (`12 bạn bè`), Header Profile dropdown, Messenger sidebar shortcut, and Notifications sheet.
- **No Duplicate Full Profile Cards:** Friend list rows/cards must stay compact (avatar + name + `@handle` + decorative title or mutual count + 1 primary action + `⋯` overflow). Clicking avatar/name navigates to `/profile/:userId`.
- **Privacy Visuals:** Preserve exact FE-13B locked/neutral patterns (`Chỉ bạn bè mới xem được`, neutral `Không tìm thấy hồ sơ`, and `TRANG TRÍ` label on decorative titles).

---

## 2. Missing Screens Requested for FE-16B

### Screen 1: `F16-S1` — Friends Hub & Friends List (`/friends`)
- **Purpose:** Manage accepted friends, see friend count, search people inline, and jump to Profile, Messenger, or Duo/Group Challenge invites.
- **Entry Points:** Own Profile `12 bạn bè` link, Header Profile dropdown (`Bạn bè & Lời mời`), Messenger sidebar `Bạn bè` icon.
- **Required Elements:**
  - 2-row Header + Unified Toolbar (`Bạn bè (N)` | `Lời mời (badge)` | `Gợi ý` + inline search pill).
  - Compact Friend Card: Fox V2/initials avatar, Display Name, `@handle`, subtle `Cấp X` + `Bạn từ 08/2026` or mutual count, primary `Nhắn tin` button, and `⋯` overflow menu (`Xem hồ sơ`, `Mời Duo Challenge`, `Hủy kết bạn`, `Chặn`).
  - Subtle `Danh sách đã chặn` link/button in header or footer.
- **Interaction States:** Default list, Loading skeletons (6 cards), Empty friends (Fox camp illustration + CTA to `Gợi ý`), Search active (`F16-S2`), Search no results, Offline/Error banner with Retry.
- **Responsive Variants:**
  - **Desktop (`1440×900`, `1280×800`, `1024×768`):** 3-col cards (`>= 1200px`) / 2-col cards (`1024px`).
  - **Tablet (`834×1112`):** 2-col cards, toolbar wraps cleanly.
  - **Mobile (`390×844`, `375×812`):** 1-col stack, ≥44px touch targets, `⋯` menu opens as a Bottom Sheet.
- **Existing Components to Reuse:** `AlbumPage` / `ShopHubPage` toolbar styles, `FoxStage` (empty state), `PrivacyPill`, `DecorativeLabel`.
- **Privacy Constraints:** Never display private albums, hidden Streaks, or blocked users in the list.

### Screen 2: `F16-S2` — Inline People Search (`/friends?q=...`)
- **Purpose:** Search LifeQuest users by name or `@handle` with clear relation-aware actions and duplicate-request prevention.
- **Entry Points:** Typing in the toolbar search pill on `/friends`.
- **Required Elements:**
  - Search result rows grouped or tagged cleanly by relation:
    - `NON_FRIEND` / `GROUP_MEMBER` → `Kết bạn` (coral primary)
    - `PENDING_OUT` → `Đã gửi lời mời` (muted pill + `Hủy`)
    - `PENDING_IN` → `Chấp nhận` (emerald) + `Từ chối`
    - `FRIEND` → `Bạn bè` badge + `Nhắn tin`
  - Explicit `Không tìm thấy người dùng` empty state with `Xóa từ khóa` button.
- **Responsive Variants:** Desktop/Tablet 2-col or centered 760px list; Mobile 1-col with ≥44px action buttons.
- **Privacy Constraints:** Blocked users (`BLOCKED_BY_ME` or `BLOCKED_BY_OTHER`) MUST NOT appear in search results.

### Screen 3: `F16-S3` — Friend Requests Inbox (`/friends/requests`)
- **Purpose:** Review and act on Incoming (`Lời mời đến`) and Outgoing (`Đã gửi`) friend requests.
- **Entry Points:** Toolbar `Lời mời` tab, Notifications sheet item click.
- **Required Elements:**
  - Sub-toggle pill: `Lời mời đến (N)` | `Đã gửi (N)`.
  - Incoming Request Card: Avatar, Name, `@handle`, `Cấp X`, mutual friends count, timestamp (`2 giờ trước`), optional short note (if present in preview), prominent `Chấp nhận` (primary/emerald) + `Từ chối` (secondary).
  - Outgoing Request Card: Avatar, Name, `@handle`, sent timestamp, `Hủy lời mời` button (with honest preview note until Backend cancel endpoint exists).
- **Interaction States:** Default, Loading, Empty incoming, Empty outgoing, Action in-flight spinner, Failed action inline alert, Accepted toast with `Xem hồ sơ` shortcut.
- **Responsive Variants:** Desktop/Tablet 2-col cards; Mobile 1-col with full-width 2-button CTA row (`min-height: 44px`).
- **Privacy Constraints:** Request cards show ONLY public identity info (Name, `@handle`, Level, Fox portrait, mutual count) — never private bio/streak/albums.

### Screen 4: `F16-S4` — Suggested Friends (`/friends/suggestions`)
- **Purpose:** Discover potential companions based on shared groups/goals (UI-only preview until Backend suggestions API exists).
- **Entry Points:** Toolbar `Gợi ý` tab, Empty Friends CTA.
- **Required Elements:**
  - Honest subtle pill: `Gợi ý xem trước · Đang chờ API gợi ý`.
  - Suggestion Card: Avatar, Name, `@handle`, reason pill (`Cùng nhóm Chạy bộ Q7`, `3 bạn chung`, `Cùng mục tiêu IELTS`), `Kết bạn` button + subtle `Ẩn` (`×`) dismiss button.
- **Interaction States:** Default, Empty (all dismissed/sent), Sent transition (`Đã gửi lời mời`).
- **Responsive Variants:** Desktop 3-col, Tablet 2-col, Mobile 1-col.
- **Privacy Constraints:** Never suggest blocked users or private accounts that opted out; show public identity fields only.

### Screen 5: `F16-S5` — Unfriend / Block Confirmation & Blocked Users Sheet + Notification Request Row
- **Purpose:** Prevent accidental destructive actions, clearly explain privacy consequences, allow managing blocked users, and provide a clean Notification entry point for incoming Friend Requests.
- **Required Elements:**
  - **Unfriend Confirmation:** Clear message (`"Hủy kết bạn với [Tên]? Bạn và người này sẽ không còn thấy Album/Moments dành cho bạn bè của nhau."`) + `Hủy` / `Xác nhận hủy kết bạn`.
  - **Block Confirmation:** Clear message (`"Chặn [Tên]? Mọi quan hệ bạn bè và lời mời sẽ bị gỡ, người này sẽ không thể tìm thấy hay xem hồ sơ của bạn."`) + `Hủy` / `Chặn người dùng` (danger red).
  - **Blocked Users Drawer/Modal:** Simple list of blocked users with `Bỏ chặn` button + empty state.
  - **Notifications Sheet Row (`DashboardSheets.tsx`):** Compact Friend Request notification card (avatar + `Thu Hà đã gửi lời mời kết bạn` + `2 giờ trước` + quick `Xem lời mời` link to `/friends/requests`).
- **Responsive Variants:** Centered modal (`max-width: 440px`) on Desktop/Tablet; **Bottom Sheet** with drag handle and ≥44px stacked buttons on Mobile (`<= 640px`).

---

## 3. Minor Update to Existing Profile (`FE-13B`)
- **Profile `Bạn bè` Tab + Clickable Friend Count (`F16-E1`):**
  - Add a 5th capsule tab **`Bạn bè`** alongside `Tổng quan | Huy hiệu | Album | Moments` on Own Profile (`SELF`) and Friend Profile (`FRIEND`, respecting privacy).
  - Make the **`12 bạn bè`** counter in the Profile header clickable so it jumps directly to the **`Bạn bè`** tab (with a quick link `"Quản lý & Tìm thêm bạn →"` opening `/friends` / `/friends/requests`).
  - On `FRIEND` profiles, show mutual friends highlighted at the top of the `Bạn bè` tab without exposing private/blocked users.
  - **Scope Note on Followers (`Người theo dõi`):** LifeQuest uses a mutual **Friends (`Friendship`)** model on Backend (no asymmetric Follow/Followers table). Do **not** invent a separate Followers/Following counter unless Backend Follow support is approved in a future phase.
- **`GROUP_MEMBER` State Badge:**
  - Add a subtle **`GROUP_MEMBER`** visual pill on `/profile/:userId` when viewing a non-friend who shares a Quest Group (e.g., `Cùng nhóm Chạy bộ Q7`), keeping Friend-only stats/albums locked while permitting `Kết bạn` and viewing shared Group Albums.
