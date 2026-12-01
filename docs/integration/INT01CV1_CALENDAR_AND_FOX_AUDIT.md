# INT-01C.V.1 — Journey Calendar, Dashboard/Fox, Responsive & Mock Data Audit

**Date:** 2026-12-01  
**Primary Runtime:** `http://127.0.0.1:45531` (`assets/index-C4A30nfV.js` / `assets/index-Bx7diZSi.css`)

---

## 1. Journey Calendar Audit (Month / Week / Day View)

- **Month View** ([audit-calendar-month.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int01cv1/audit-calendar-month.png)): Renders live scheduled Tasks, Quests, and Deadlines (`Deadline gần nhất` card shows live Quest `Hành trình V1 ... · 08/12`).
- **Week View** ([audit-calendar-week.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int01cv1/audit-calendar-week.png)): Switches cleanly without overflow.
- **Day View** ([audit-calendar-day.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int01cv1/audit-calendar-day.png)):
  - **LIVE:** Displays `"Ảnh minh chứng hôm nay"` with the real submitted proof image from `V1 Proof Task` (`dayViewProofImgs: 1`) loaded via authenticated `usePrivatePhoto`.
  - **Minor P2 visual note:** `CalendarDayProofs` renders the proof thumbnail without a card wrapper/minimum display box (a 10×10px test PNG appears tiny); right-hand Moments preview box honestly states `"Chưa có ảnh khoảnh khắc — chờ Backend Media API."`

---

## 2. Dashboard & Fox Audit

- **Evidence:** [after-v06-dashboard-fox.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int01cv1/after-v06-dashboard-fox.png)
- **Quick Create:** Visible (`Hôm nay bạn muốn làm gì?`), Task/Habit/Quest switcher + Today/Tomorrow/This Week chips operational.
- **XP / Coin / Level:** Left `PlayerStatsRail` and `DesktopHeader` `Lv.1` badge reflect live server values (`1` streak, `5` Xu after Task completion); Heart System intentionally untouched (`3`).
- **Fox Companion:** 3D Fox V2 Gate I (`32/32` verified) renders cleanly with greeting, notification CTA bubble, and zero WebGL errors.

---

## 3. Responsive QA (`1440×900` Desktop & `390×844` Mobile)

| Route | Desktop `1440×900` | Mobile `390×844` | Result |
| --- | --- | --- | --- |
| `/` (Dashboard) | `1440/1440` (`0` overflow) | `390/390` (`0` overflow) | **PASS** |
| `/work/tasks/:id` (Task Detail + Proof) | `1440/1440` (`0` overflow) | `390/390` (`0` overflow) | **PASS** |
| `/work/quests/:id` (Quest Detail) | `1440/1440` (`0` overflow) | `390/390` (`0` overflow) | **PASS** |
| `/calendar` (Journey Calendar) | `1440/1440` (`0` overflow) | `390/390` (`0` overflow) | **PASS** |
| `/profile` (Profile + Edit Modal) | `1440/1440` (`0` overflow) | `390/390` (`0` overflow) | **PASS** |

---

## 4. Remaining Mock Data Inventory (Tracked by Future Checkpoint)

| Surface | Status | Observed Mock Data | Target Replacement Checkpoint |
| --- | --- | --- | --- |
| Profile "Thành tích Streak & Quest" & Badges (`6/12`) | `MOCK_ONLY` | Static sample items (`Chạy 10km đầu tiên`, `Đạt IELTS 6.5`) | `INT-01D` / Gamification Achievements |
| Profile Album & Moments (`Khoảnh khắc`) | `MOCK_ONLY` | Local preview albums/photos | Shared Media Album Slice (`INT-02F`) |
| Floating Chat Bubbles & Messenger (`/messages`) | `MOCK_ONLY` | Preview conversations (`Minh Anh`, `Nhóm Chạy Bộ`) | Messenger Backend Slice (`B-06`) |
| Task/Quest Collaboration & Habit Duel 1v1 | `MOCK_ONLY` | In-memory `socialCollaborationStore` | Collaboration / Duel Backend Slice (`B-02`, `B-03`, `B-05`) |
| Shop & Wardrobe Purchase | `MOCK_ONLY` | Local cosmetic catalog (`TRANG TRÍ` preview) | Shop/Inventory Backend Slice |
