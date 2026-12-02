# INT-02C.2 — Journey Calendar Live Integration Report

**Checkpoint:** `INT-02C`  
**Status:** Implemented & Verified (`100%` automated gates green)

---

## 1. Architecture & Performance Improvement

### Eliminating N+1 Schedule Fetching
Previously, projecting recurring schedules onto Calendar cells risked fetching schedules per quest or per day cell.
- Backend now exposes `GET /api/v1/schedules?isActive=true`, returning all active user-scoped `QuestSchedule` records with their parent `Quest` in **1 single HTTP request**.
- Express query-string boolean coercion was fixed in `schedulesRepository.js` (`filters.isActive === true || filters.isActive === 'true'`) and verified across all 4 query cases (`true`, `false`, omitted, invalid string -> `400`).

### Frontend Live Calendar Wiring
- `front-end/src/hooks/useCalendarData.ts`: Made all calendar React Query keys account-scoped (`userKey`) and wired invalidation of `['work', 'allSchedules']`.
- `front-end/src/features/calendar/calendarUtils.ts` & `CalendarPage.tsx`:
  - Uses `useUserSchedulesQuery({ isActive: true })`, `useWorkQuestsQuery({})`, `useWorkGoalsQuery()`, and `useTaskExecutionsQuery()`.
  - Projects real `ONE_TIME` and `RECURRING` (`DAILY` / `WEEKLY`) schedules onto Month, Week, and Day views with completion states matched from `QuestExecution`.
  - Removes prototype mock Habits and demo Moments when authenticated.
- `front-end/src/features/calendar/CalendarDailyAgendaPanel.tsx`:
  - Renders `{monthSummary.habits} Habit` when authenticated (removing the `(mẫu)` prototype suffix while preserving unauthenticated mocked tests).
  - Moment section honestly displays `Chưa có ảnh khoảnh khắc — chờ Backend Media API` without fabricating media items.

---

## 2. Verified Calendar Views

| View | Verified Behavior | Screenshot |
|---|---|---|
| **Month View** | Renders scheduled Task (`INT02C Calendar Task`), recurring Habit paw badges across active dates, selected-day summary (`1 Task đến hạn · 1 Thói quen`), and clean footer (`1 Task · 1 Habit · 0 Quest · Moment: —`) | [05-calendar-month.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02c/05-calendar-month.png) |
| **Week View** | Renders recurring Habit slots (`07:30`) across active weekdays and scheduled Task (`13:32`) | [06-calendar-week.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02c/06-calendar-week.png) |
| **Day View** | Renders full chronological timeline with both `INT02C Calendar Habit` (`07:30 - 08:00`) and `INT02C Calendar Task` (`Hạn chót · 13:32`) | [07-calendar-day.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02c/07-calendar-day.png) |
| **Daily Agenda Panel** | Shows selected date header, `1 Task đến hạn · 1 Thói quen`, `Xem hành trình ngày này`, and clean live Month Summary footer | [08-calendar-agenda.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02c/08-calendar-agenda.png) |

---

## 3. Regression Safety
- Existing mocked Playwright test `e2e/calendar.spec.ts` (Fox-free viewport-fit, due Task count badges, 0px sidebar alignment) continues to **PASS** without modification.
- Live E2E `habit-calendar-streak.live.spec.ts` Scenario C verifies live Month, Week, Day, and Daily Agenda against real Docker Backend + PostgreSQL.
