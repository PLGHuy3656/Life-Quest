# LIFEQUEST — FE-19C: UI Baseline Freeze Decision

**Date:** 2026-11-29
**Source reviewed:** `fix/FE` @ `ed0ce02` plus the uncommitted working tree, snapshot taken 09:05 UTC. Details are in `FE19C_FINAL_VISUAL_ACCEPTANCE.md`.

## Decision: **BLOCKED**, narrowly

Both P0 items are resolved and most FE-19A P1 items now pass in live renders. **Four P1 defects remain, and three of them sit on the primary journeys the freeze is meant to lock:**

1. **F-01.** The sender sees **Chấp nhận / Từ chối** on their own Task-collaboration and Habit Duel invitations, in both Messenger and Notifications. Task collaboration is also categorised as "Thử thách".
2. **F-02.** A Task invitation card is posted to the wrong conversation: it goes to the default `conv-minh-anh` regardless of who was invited.
3. **F-03.** The in-chat Fox chibi covers the Messenger composer send button at 834, 390 and 375.
4. **F-04.** "Epic" is still shown to users (FE-19A P1-07 is not resolved on screen). The collaborative Quest shows a second, unrelated shared project.

None of these needs Backend work or new screens. All four are small, component-level fixes, roughly 4 files:

- `TaskShareCollabSheet.tsx`
- the invitation card / notification mapping
- `ChibiFoxWidget` visibility in Messenger
- `QuestDetailPage.tsx` / `QuestCheckpointMap.tsx` labels and conditional render

**Recommendation.** Run one short **FE-19D** pass on F-01 to F-04. Then re-run the 6-viewport render and these journeys:

- A. Task → Invite → Messenger
- B. Quest → Shared Project → Assign/Review
- C. Habit → Duel → Messenger

If they pass, the baseline can be frozen as **READY_WITH_LIMITATIONS** with no further review cycle.

## Resolved P0

| ID | Result |
|---|---|
| P0-01 Task invitation | Resolved. Three-mode sheet; invite sends; pending pill shows; completed-task share qualifies the streak. |
| P0-02 Legacy Challenge cards | Resolved. No legacy cards in 5 conversations; Habit Duel is intact; `/challenges/*` redirects. |

## FE-19A P1 status

| Status | Items |
|---|---|
| **Passed (live)** | P1-01 mobile header and 44 px bell · P1-02 chat heads · P1-03 tablet nav · P1-04 streak consistency · P1-05 mock identity · P1-08 error copy · P1-10 Fox dialogue · P1-11 mutual friends · P1-13 basic keyboard |
| **Partial, downgraded to P2** | P1-09 label variants · P1-12 colour near-duplicates. Neither is visually material. |
| **Remaining P1** | P1-06 is partial (routes correct; sender-side actions wrong → F-01) · P1-07 not resolved (→ F-04) |
| **New P1** | F-02 wrong conversation · F-03 Fox chibi obstructs the composer |

## Acceptable UI-only limitations (do not block the freeze)

- Every DEMO / Xem trước / Mô phỏng cục bộ surface is labelled honestly. Nothing claims server verification.
- Habit check-in is disabled pending the Habit API.
- Payment is disabled ("Chờ Payment API") and prices are illustrative.
- Media upload is a local preview.
- The Fox overlay uses a dark cinematic stage, an approved exception to the cream surfaces.
- P2 items F-05 to F-12 and FE-19A P2-01 to P2-09 go to the post-freeze backlog.

## Backend dependencies (not prerequisites for the UI freeze)

These are B-01 to B-06 in `FE18L_REMAINING_BACKEND_DEPENDENCIES.md`:

- standalone Habit and check-in API;
- server-side Habit Duel scoring and DRAW;
- server-verified TASK-only Social Streak;
- Personal Streak cutoff;
- Shared Quest Project API;
- Messenger and Notifications persistence.

## Unverified

- Real Backend.
- Full screen-reader pass.
- Hardware-GPU 3D Fox.
- Physical-device safe areas.
- Invitee-side accept/decline (needs a second account).
- Album photo detail and share; `/album/:id`; register steps 2–7.
- Re-running the FE-19B automated suites. Not repeated, because this checkpoint is review-only.

## Approval

This document recommends; it does not freeze. The UI is **not** declared frozen, and nothing was committed or pushed. Freezing needs explicit approval from the user after FE-19D, or a decision to accept F-01 to F-04 as known limitations.
