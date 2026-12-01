# INT-01D — Scheduler & Missed-Job Reconciliation QA

## 1. Tested Failure & Recovery Scenarios (`habitStreakAndHeart.test.mjs`)
- **Pre-activation safety:** Dates `< activationDate` (`2026-11-19`) return `{ skipped: true, reason: 'BEFORE_ACTIVATION' }` — zero retroactive penalties.
- **Open-day safety:** Today (`2026-11-28`) returns `{ skipped: true, reason: 'DAY_NOT_CLOSED' }` — never penalizes before midnight closes.
- **Unscheduled Task & Empty Day:** Unscheduled task without `dueAt` or schedule produces `EMPTY_DAY`, `heartDelta = 0`, resets `consecutiveFailedDays = 0`.
- **Multi-day downtime catch-up:** `reconcileUserHearts` across 5 elapsed closed days (`Nov 23..Nov 27`) evaluates strictly chronologically, applying pairs (`Nov 23+24 -> 1`, `Nov 25+26 -> 0`, `Nov 27 -> 0` floor), with zero negative balance and zero duplicate ledger rows on repeated calls.
- **Zero-Heart non-blocking:** User at `0` Hearts can still create Tasks (`POST /quests` -> `201`) and continue normal usage.
