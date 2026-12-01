# INT-01D — Notification V1 & Fox Mascot Handoff

## 1. Notification V1 Integration
- Added `EVENT_TYPES.HEART_LOST = 'gamification.heart_lost'` in `backend/src/common/events/eventTypes.js`.
- After a committed `HeartLedger` deduction (`heartDelta < 0`), `heartService.evaluateBusinessDayForUser` invokes `notificationsService.notifyUser` with:
  - Title: `Bạn vừa mất 1 tim`
  - Body: `Bạn đã mất 1 tim vì chưa hoàn thành các công việc trong hai ngày liên tiếp.`
  - Payload: `{ evaluationId, businessDate, balanceAfter }`
- Isolated in `try/catch` post-commit so notification errors never roll back Heart ledger integrity. Verified 1 notification per deduction under concurrent evaluation in `habitStreakAndHeart.test.mjs`.
- Note on durability: Notification V1 uses direct DB persistence via `notificationsService.notifyUser` + REST polling; durable queue/retry/push (Notification V2 / Socket.IO) remains tracked for `INT-01E`.

## 2. Fox Mascot Handoff
- Fox Gate I assets (`32/32` SHA-256) remain completely untouched.
- Existing `foxDialogueBus` has no dedicated `HEART_LOST` animation state in Gate I; Heart functionality operates independently of Fox runtime and is never triggered from client mascot events. Dedicated `HEART_LOST` Fox reaction is formally deferred to `INT-01K`.
