# INT-01C.1 — Duplicate Detection & Reward Protection Policy

## 1. Decision Outcomes
| Outcome | Machine Code | HTTP Status | Behavior | Reward / Completion Impact |
| --- | --- | --- | --- | --- |
| `EXACT_DUPLICATE` | `PROOF_DUPLICATE_EXACT` | `409 Conflict` | Blocks upload AND blocks completion. Returns safe owner-scoped `matchedReference` (`executionId`, `taskTitle`, `completedAt`). Cannot be bypassed via `acknowledgeSimilarProof`. | Execution stays `IN_PROGRESS`; 0 XP, 0 Coin, 0 Level, 0 Streak, 0 Quest/Epic progress. |
| `SIMILAR_PROOF` | `PROOF_SIMILAR_IMAGE` | `200` on upload (`integrity.status = 'SIMILAR_PROOF'`); `409` on complete without acknowledgement | Advisory warning. Explains the photo resembles a prior proof and recommends choosing a new photo; allows explicit acknowledgement (`acknowledgeSimilarProof: true`). | Completion disabled in UI until user chooses a new photo or explicitly confirms it is a new photo. No automatic punishment or Heart deduction. |
| `VALID_PROOF` | `PROOF_VALID` | `200 OK` | Normal proof persistence and completion flow. | Normal server-authoritative XP/Coin/Streak grant. Does **not** guarantee real-world activity occurred. |

## 2. Policy Boundaries
- **Scope:** Authenticated user's own proof history (`userId`-scoped). No global cross-account blocking or cross-account hash/title/date exposure.
- **Cross-entity:** Enforced across Standalone Tasks, Quest/Chặng child Tasks, and Recurring Habits, across all calendar days (a photo used yesterday cannot be reused today).
- **Non-proof media:** Avatars (`PUT /api/v1/media/avatar`) and future Social/Messenger/Album media are **not** subject to proof-consumption uniqueness.
- **Historical preservation:** Existing completed executions and XP/Coin ledgers are never deleted or penalized.
- **Honest limitations:** Photo hashing prevents exact byte reuse and warns on perceptual similarity; it does **not** verify real-world task completion or constitute complete fraud prevention.
