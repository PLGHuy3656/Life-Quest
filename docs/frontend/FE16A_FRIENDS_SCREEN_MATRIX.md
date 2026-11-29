# LIFEQUEST — FE-16A: FRIENDS & FRIEND REQUESTS SCREEN MATRIX

**Date:** 2026-11-28  
**Baseline:** `fix/FE @ f81cd39` (READ-ONLY Audit)

---

## 1. Screen Coverage Matrix

| Screen ID | Screen / Surface | Route / Mount | Status | Desktop (`1440/1280/1024`) | Tablet (`834×1112`) | Mobile (`390/375`) | Design Needed (FE-16B)? |
| :--- | :--- | :--- | :---: | :--- | :--- | :--- | :---: |
| **F16-S1** | Friends Hub & Friends List | `/friends` | **MISSING** | 2-row header + unified toolbar + 2/3-col compact friend cards + inline search | 2-col cards | 1-col stack, ≥44px buttons | **YES** |
| **F16-S2** | People Search Results | `/friends?q=...` (inline) | **MISSING** | Live search bar with relation-aware action pills (`Bạn bè`, `Đã gửi`, `Chấp nhận`, `Kết bạn`) + empty/no-result state | Same | Full-width search + 1-col results | **YES** |
| **F16-S3** | Friend Requests (Incoming & Outgoing) | `/friends/requests` | **MISSING** | Sub-tabs (`Lời mời đến (N)` / `Đã gửi (N)`), request cards with mutual friends, optional note, Accept/Decline/Cancel | 2-col or full-width list | 1-col cards, stacked 44px CTA row | **YES** |
| **F16-S4** | Suggested Friends | `/friends/suggestions` | **MISSING** | Curated suggestion cards with reason tag (`Cùng mục tiêu`, `Bạn chung`, `Nhóm Quest`) + `Kết bạn` / `Ẩn` | 2-col cards | 1-col cards | **YES** |
| **F16-S5** | Unfriend & Block Confirmation Sheet/Dialog + Blocked List | Modal / Bottom Sheet | **MISSING** (list & mobile sheet) | Centered dialog (`440px`) explaining privacy impact + Blocked Users management drawer | Centered dialog | Native-feel **Bottom Sheet** | **YES** |
| **F16-E1** | Own Profile (`Bạn bè` tab & clickable `12 bạn bè`) | `/profile` | **PARTIAL** | Add 5th capsule tab `Bạn bè` + clickable `12 bạn bè` counter in header, with quick link to `/friends` (mutual Friends model; no Followers) | Same | Same | **YES (compact tab layout)** |
| **F16-E2** | Peer Profiles (`FRIEND`, `NON_FRIEND`, `PENDING_IN`, `PENDING_OUT`, `BLOCKED`, `NOT_FOUND`) | `/profile/:userId` | **IMPLEMENTED (MOCK)** | Already implemented in `ProfileBoundaryPage.tsx`; add `GROUP_MEMBER` badge/projection + sync with `friendsStore` | Same | Same | Minor (`GROUP_MEMBER` state note) |
| **F16-E3** | Messenger Peer Profile Link & Quick Friends Entry | `/messages` | **PARTIAL** | Fix `ConversationDetailsPanel` `/profile` → `/profile/:userId` + add compact `Bạn bè` shortcut in `ConversationSidebar` | Same | Same | No (reuse FE-06A) |
| **F16-E4** | Notifications Sheet — Friend Request Entry | `DashboardSheets` (`notifications`) | **MISSING** | Replace static `UNAVAILABLE` box with preview Friend Request cards linking to `/friends/requests` (clearly labelled when preview) | Same | Bottom/Side sheet | **YES (compact item card)** |

---

## 2. Mandatory UI States Per Screen

| Screen | Loading | Empty | Error / Offline | Success Feedback |
| :--- | :--- | :--- | :--- | :--- |
| **F16-S1 Friends List** | 6 skeleton cards | Fox V2 camp illustration + `"Chưa có bạn đồng hành"` + CTA `"Tìm bạn bè"` | Inline alert + `"Thử lại"` button | Toast (`"Đã hủy kết bạn..."` / `"Đã chặn..."`) |
| **F16-S2 People Search** | 3 skeleton rows | `"Không tìm thấy người dùng khớp từ khóa"` + `"Xóa tìm kiếm"` | Offline/error banner + retry | Button transitions inline to `"Đã gửi lời mời"` |
| **F16-S3 Requests** | 3 skeleton request cards | Separate empty states for Incoming (`"Không có lời mời nào đang chờ"`) and Outgoing (`"Bạn chưa gửi lời mời nào"`) | Inline failed-action banner, preserves list item | Toast (`"Đã trở thành bạn bè với ..."`) + card moves to Friends |
| **F16-S4 Suggestions** | 4 skeleton cards | `"Hiện chưa có gợi ý mới"` + `"Tìm theo tên"` | Inline retry banner | Card updates to `"Đã gửi lời mời"` or dismisses smoothly |
| **F16-S5 Confirm / Blocked** | Button spinner (`Đang xử lý...`) | `"Danh sách chặn đang trống"` | Inline alert inside dialog (never closes silently on failure) | Toast + immediate privacy projection update |
