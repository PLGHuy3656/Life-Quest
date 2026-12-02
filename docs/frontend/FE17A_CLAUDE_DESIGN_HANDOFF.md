# LIFEQUEST — FE-17A: CLAUDE DESIGN HANDOFF (FE-17B SCOPE)

**Date:** 2026-11-28  
**Design System Baseline:** Warm Companion / Adventure Journal (`#F5F3EE` canvas, `#FBF7EF` paper/toolbar, `#FFFFFF` elevated card, `#16324A` navy ink, `#F26B3A` Fox coral accent, `#168C78` emerald accent, `#D99B1E` coin gold, Plus Jakarta Sans).  
**Constraint:** Preserve approved Header, Profile (`FE-13B`), Album (`FE-14B`), Shop (`FE-15`), Friends (`FE-16`), and Messenger (`FE-06A`) styling. **Do not add a new top-level navigation item.** Only design the 4 missing Notifications boards below.

---

## Board 1: `N17-S1` — Header Notification Bell & Quick Dropdown (Desktop / Tablet)
- **Entry Point:** Clicking the existing `<Bell />` icon in `DesktopHeader.tsx` (now enhanced with coral unread count badge capped at `99+`, hidden when `0` or guest).
- **Required Information:**
  - Header: `Thông báo` + unread badge (`5 chưa đọc`) + `Đánh dấu tất cả đã đọc` text button + gear icon linking to `/settings` (Notifications section).
  - Quick toggle pill: `Tất cả` | `Chưa đọc`.
  - Scrollable list of latest 6–8 notifications: category icon medallion (color-coded by category), bold/regular title, 1–2 line summary, relative timestamp (`5 phút trước`), unread coral dot, and optional compact inline action (e.g., `Chấp nhận` / `Từ chối` for incoming Friend Request).
  - Footer: `Xem tất cả thông báo →` button navigating to `/notifications`.
- **Interactions:** Click row → marks read + opens safe destination (or calm preview/unavailable notice); click `Đánh dấu tất cả đã đọc` → clears unread dots & badge; `Escape` / outside click closes popover and restores focus to Bell.
- **Responsive Adaptation:**
  - **Desktop (`1440×900`, `1280×800`, `1024×768`):** `400px` wide anchored popover (`max-height: 520px`, `border-radius: 20px`), right-aligned cleanly inside viewport.
  - **Tablet (`834×1112`):** `380px` popover or direct `/notifications` navigation.
  - **Mobile (`390×844`, `375×812`):** Bypass dropdown and open `N17-S3` full-screen `/notifications`.
- **Reuse:** `DesktopHeader.tsx` circle button, `FriendsPage` pill/badge styles, `Chip`.
- **Privacy & Mock/API:** Never render private notifications for unauthenticated guests; show subtle `Xem trước cục bộ` tag for UI-only preview items.

---

## Board 2: `N17-S2` — Full Notifications Center (`/notifications`)
- **Entry Point:** `Xem tất cả thông báo` in `N17-S1`, Mobile Bell button, or deep-link `/notifications`.
- **Required Information:**
  - **2-row Header + Unified `#FBF7EF` Toolbar** (matching `FriendsHubPage`, `AlbumPage`, `ShopHubPage`):
    - **Row 1:** Title `Trung tâm Thông báo` + subtle `Xem trước cục bộ · 14/28 sự kiện sẵn sàng trên Backend` pill + right actions: `Đánh dấu tất cả đã đọc`, `Cài đặt thông báo` (`/settings`).
    - **Row 2 (`#FBF7EF` bar):** Dark-navy segmented capsule `Tất cả` | `Chưa đọc (N)` + horizontal scrollable category filter chips (`Tất cả`, `Nhiệm vụ`, `Quest & Thưởng`, `Bạn bè`, `Tin nhắn`, `Social`, `Thử thách`, `Fox & Streak`, `Hệ thống`).
  - **Grouped Timeline Sections:** `Hôm nay`, `Hôm qua`, `Trước đó`.
  - **Notification Row Card:** Category icon badge, optional actor avatar, title + body, timestamp, unread coral dot + `Chưa đọc` sr-only label, contextual action button(s) (`Chấp nhận`/`Từ chối`, `Mở nhiệm vụ`, `Xem Ví Xu`, `Xem trước FE-18`), and `⋯` overflow (`Đánh dấu đã đọc/chưa đọc`, `Ẩn thông báo`).
- **Responsive Adaptation:**
  - **Desktop (`1440×900`–`1024×768`):** Centered `max-width: 920px` single-column timeline inside Fox-free workspace.
  - **Tablet (`834×1112`):** Full-width padded `740px` timeline, horizontal chip rail.
  - **Mobile (`390×844`, `375×812`):** See `N17-S3`.
- **Reuse:** `FriendsHubPage` toolbar/capsule/card tokens, `FoxStage` (empty state), `PrivacyPill`.
- **Privacy & Mock/API:** Clearly distinguish Backend-supported events vs UI-only preview events; never fabricate live Coin/XP payouts or realtime push delivery.

---

## Board 3: `N17-S3` — Mobile Full-Screen Notifications & Bottom-Sheet Actions (`390×844`, `375×812`)
- **Entry Point:** Tapping Bell icon in `AppShell.tsx` mobile header.
- **Required Information:**
  - Sticky compact header (`Thông báo`, unread count pill, `Đọc hết` action, gear icon).
  - Horizontally scrollable category filter chips (`min-height: 44px` touch area).
  - Compact 1-column notification cards with `>= 44px` tap targets and `⋯` overflow button.
  - **Bottom Sheet** (`border-radius: 22px 22px 0 0` + drag handle + `env(safe-area-inset-bottom)`): `Đánh dấu đã đọc / chưa đọc`, `Mở trang đích`, `Ẩn thông báo này`, `Cài đặt thông báo`.
- **Reuse:** `FriendDialogs.tsx` bottom-sheet pattern, `AppShell` mobile safe-area conventions.

---

## Board 4: `N17-S4` — Notification Edge States, Safe Fallbacks & Settings Extension
- **Entry Point:** Triggered inside `N17-S1` / `N17-S2` / `N17-S3` and `SettingsPage.tsx` (`Thông báo` section).
- **Required States to Design:**
  1. **Loading State:** 5 calm shimmer skeleton rows (respecting `prefers-reduced-motion`).
  2. **Empty State (All & Unread):** Fox camp illustration (`FoxStage` compact) + `"Bạn đã cập nhật hết thông báo!"` + CTA (`Quay lại Trang chủ` / `Xem tất cả`).
  3. **Error & Offline Banners:** Calm inline alert with `Thử lại` button (`role="alert"` / `role="status"`).
  4. **Missing / Deleted Target & Permission Revoked Modal/Inline Notice:** Calm neutral sheet (`"Nội dung này không còn tồn tại hoặc bạn không có quyền truy cập"`) — zero broken links, zero private data leakage.
  5. **FE-18 Pending Destination Preview:** Honest sheet for `duo.invite` / `challenge.invite` / `challenge.completed` explaining Challenge Details will arrive in FE-18.
  6. **Settings Notifications Extension (`SettingsPage.tsx`):** Keep the live global `notificationEnabled` toggle at top; optionally show a clearly labelled `"Tùy chỉnh theo nhóm thông báo (Sắp ra mắt · Chờ API)"` preview list below without breaking the live toggle.
