# INT-01D — Habit History & Weekly Statistics Contract

## 1. Endpoint (`GET /api/v1/schedules/:scheduleId/history`)
Authenticated owner-only endpoint (`Asia/Ho_Chi_Minh` business-day authority).

## 2. Response Payload
```json
{
  "success": true,
  "data": {
    "scheduleId": "<uuid>",
    "questId": "<uuid>",
    "today": "2026-12-01",
    "timezone": "Asia/Ho_Chi_Minh",
    "streakUnit": "OCCURRENCES",
    "currentStreak": 4,
    "longestStreak": 7,
    "weekStart": "2026-11-30",
    "weekEnd": "2026-12-06",
    "weekCompleted": 1,
    "weekScheduled": 3,
    "weekRemaining": 2,
    "weekCompletionRate": 33,
    "days": [
      {
        "date": "2026-12-01",
        "status": "COMPLETED | INCOMPLETE | MISSED | UNSCHEDULED | FUTURE",
        "occurrenceId": "<scheduleId>:2026-12-01",
        "executionId": "<uuid | null>",
        "completedAt": "2026-12-01T08:15:00.000Z",
        "proofUrl": "/api/v1/media/<mediaId>",
        "xpEarned": 10,
        "coinEarned": 5
      }
    ]
  }
}
```

## 3. Contract Invariants
- Always returns 28 Monday-to-Sunday calendar cells ending on the Sunday of the current business week.
- Empty/unscheduled days are derived from `isScheduledOn(schedule, date)` without inserting synthetic DB rows.
- `weekScheduled` reflects actual scheduled occurrences in `[weekStart..weekEnd]` (e.g., `3` for Mon/Wed/Fri, never hardcoded `7`).
- Historical backfill remains blocked (`assertCurrentOccurrence` rejects non-today check-ins with HTTP `400 INVALID_OCCURRENCE_DATE`).
