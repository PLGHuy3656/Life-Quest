# LIFEQUEST — FE-17A: NOTIFICATION SCREEN & UI STATE MATRIX

**Date:** 2026-11-28  
**Baseline:** `fix/FE @ f81cd39` + local FE-16C working tree (READ-ONLY Audit)

---

## 1. Required UI Experiences Coverage Matrix

| # | UI Experience | Current Status (`fix/FE`) | Existing Source Reference | Notes / Gap |
| :--- | :--- | :--- | :--- | :--- |
| 1 | Header Notification Bell | **PARTIAL** | `DesktopHeader.tsx` (L161–168), `AppShell.tsx` (L179–186) | Button exists, opens `DashboardSheets`, no badge or dropdown. |
| 2 | Unread Count Badge | **MISSING** | — | No unread badge on Desktop or Mobile Bell (`99+` cap needed). |
| 3 | Notification Dropdown (Desktop/Tablet) | **MISSING** | — | Currently opens generic `Sheet` instead of anchored quick-triage dropdown. |
| 4 | Full Notifications Center (`/notifications`) | **MISSING** | `router.tsx` (no route) | Needed for full history, 8-category filtering, bulk actions, and mobile full-screen view. |
| 5 | Category Filters (8 categories) | **MISSING** | — | No category chips/pills exist. |
| 6 | All / Unread Tabs | **MISSING** | — | No `Tất cả` / `Chưa đọc` segmented toggle. |
| 7 | Mark One as Read | **MISSING** | — | Backend `POST /api/v1/notifications/:id/read` exists in Integration; missing on `fix/FE`. |
| 8 | Mark All as Read | **MISSING** | — | Backend `POST /api/v1/notifications/read-all` exists in Integration; missing on `fix/FE`. |
| 9 | Open Destination | **MOCK** (Friend requests only) | `DashboardSheets.tsx` (L442–445) | Only Friend Request preview navigates to `/friends/requests`. |
| 10 | Contextual Actions (Accept/Decline, etc.) | **PARTIAL** | `DashboardSheets.tsx` (L435–450) | Only `Xem lời mời` button exists; no inline Accept/Decline or Challenge preview action. |
| 11 | Notification Preferences | **IMPLEMENTED** (Global toggle) | `SettingsPage.tsx` (L385–439) | Single `notificationEnabled` toggle (`LIVE`); missing per-category toggles & direct shortcut from Bell/Center. |
| 12 | Empty State (All & Unread) | **PARTIAL** | `DashboardSheets.tsx` (L455–458) | Plain 1-line text only; needs warm Fox illustration + clear CTA. |
| 13 | Loading State | **MISSING** | — | No notification skeleton rows. |
| 14 | Error State | **MISSING** | — | No error banner + Retry CTA. |
| 15 | Offline State | **MISSING** | — | No offline banner (`navigator.onLine`). |
| 16 | Missing / Deleted Destination State | **MISSING** | — | No safe neutral fallback when target task/moment/quest is deleted. |
| 17 | Permission Revoked State | **MISSING** | — | No neutral privacy fallback when viewer is unfriended/blocked or removed from group. |

---

## 2. Responsive Layout Matrix (`1440×900` → `375×812`)

| Viewport | Entry Interaction | Layout Structure | Action Presentation | Touch Target / Overflow Rule |
| :--- | :--- | :--- | :--- | :--- |
| `1440×900` | Bell → Anchored 400px Dropdown; `Xem tất cả` → `/notifications` | Centered `max-width: 920px` list inside Fox-free workspace | Inline hover actions (`Đánh dấu đã đọc`, `Chấp nhận/Từ chối`) | Standard 36–38px desktop buttons; 0 horizontal overflow |
| `1280×800` | Bell → Anchored 390px Dropdown; `/notifications` | Centered `max-width: 880px` list | Inline actions | 0 horizontal overflow |
| `1024×768` | Bell → Right-aligned 380px Dropdown; `/notifications` | Full-width center region with wrapping category rail | Inline actions | Dropdown clamped to viewport; 0 overflow |
| `834×1112` (Tablet) | Bell → `/notifications` (or compact popover) | 1-column `max-width: 740px` + horizontal scroll category chips | Inline actions (`min-height: 40px`) | 0 horizontal overflow |
| `390×844` (Mobile) | Bell → Full-screen `/notifications` | Sticky top bar + horizontal chip rail + 1-col list | Per-item `⋯` opens **Bottom Sheet** (`>= 44px` rows) + safe-area bottom inset | All interactive controls `>= 44px`; 0 overflow |
| `375×812` (Mobile) | Bell → Full-screen `/notifications` | Same as 390px with compact 12px horizontal padding | Bottom Sheet actions + sticky `Đánh dấu tất cả đã đọc` | All interactive controls `>= 44px`; 0 overflow |
