# LIFEQUEST — FE-18F: SAFE MIGRATION PLAN (FE-18C/E → FE-18G/H)

> **[SUPERSEDED — FE-18H v1 PLAN REPLACED]:** The FE-18H implementation sequence below has been **SUPERSEDED** by `docs/frontend/FE18H_V2_MIGRATION_SCOPE.md` following the approved FE-18F Revision (`FE18F_FINAL_PRODUCT_RULES.md`: Jira-like `SHARED_PROJECT`, 50% Group Streak via Verified Activity Sharing, 2/2 Duo Streak, Habit Duel `DRAW`, and Fast `1.5–2s` Fox Event Overlay). Historical KEEP/DEPRECATE analysis is retained below for audit traceability.

**Date:** 2026-11-29  
**Constraint:** Do NOT delete `/challenges/*` routes or working FE-18C/E code during FE-18F. Migration executes incrementally after FE-18G design approval.

---

## 1. Asset Disposition Matrix (KEEP / REFACTOR / DEPRECATE LATER)

### KEEP (Reuse Directly)
| File / Module | Why Keep |
| :--- | :--- |
| `src/stores/challengesStore.ts` | Hardened typed state machine (`ChallengeActionResult`, illegal transition guards, `COOP_DUO` friendship check, idempotent `qualifiedDayKeys`/`evaluatedDayKeys` in `Asia/Ho_Chi_Minh`). Extend with `CollaborationInvitation` adapters rather than rewriting. |
| `src/features/challenges/challengePrivacy.ts` | Verified privacy projections (`GROUP_MEMBER !== FRIEND`, blocked user exclusion/redaction, `PERMISSION_REVOKED`). |
| `src/features/challenges/challengeFoxBridge.ts` | Verified 14-clip mapping to `FoxEventMap.ts` (`FoxEventName` / `FoxEventPayloads`) + reduced-motion captions. Reuse inside `FoxEventOverlay`. |
| `src/features/messages/ChatTimeline.tsx`, `ConversationDetailsPanel.tsx`, `messengerStore.ts` | Live synced embedded invitation/active/result cards + `appendChallengeCardMessage` deduplication + multiple challenges per conversation. |
| `src/features/notifications/NotificationCardRow.tsx`, `notificationsStore.ts` | Bidirectional Accept/Decline sync and stable notification IDs. |
| `src/features/challenges/Challenges.test.tsx` & `e2e/challenges.spec.ts` | All 11 Vitest + 2 Playwright tests remain green during transition. |

### REFACTOR (During FE-18H After FE-18G Approval)
1. **Creation Flow:** Replace the generic 5-step Wizard as the primary creation UX with 3 focused contextual sheets/dialogs:
   - `TaskShareCollabSheet` (inside `TaskDetailPage.tsx` & `WorkPage.tsx`) — Share/Forward vs Invite to Collaborate.
   - `QuestShareCollabSheet` (inside `QuestDetailPage.tsx` & `QuestsPage.tsx`) — Share/Forward vs Invite to Collaborate (upgrading existing FE-04C preview).
   - `HabitDuelStreakSheet` (inside `HabitsPage.tsx` & Messenger) — Habit Duel 1v1, Cooperative Duo Streak, Group Streak.
2. **Primary Entry Points:** Wire Friends Hub, Friend Profile, and Messenger `+ Tạo thử thách` shortcuts to open the relevant contextual sheet (Habit Duel / Streak or Task/Quest Collaboration) rather than routing to `/challenges?create=1`.
3. **Fox Event Presentation:** Mount global `FoxEventOverlay` in `AppShell.tsx` wired to `useFoxEventOverlayStore` + `challengeFoxBridge.ts` + `CompanionProvider` single-WebGL suspension.
4. **Messenger Streak Card:** Upgrade `ConversationDetailsPanel.tsx` streak section to reflect live Duo/Group Streak transitions immediately after `FoxEventOverlay` triggers.

### DEPRECATE LATER (Only After FE-18H Verification & User Sign-Off)
- Standalone `ChallengesHubPage.tsx` (`/challenges`, `/challenges/duos`) as the primary user entry — keep as compatibility routes during FE-18H, remove only in a later approved cleanup checkpoint.
- Generic 5-step `CreateChallengeWizard.tsx` — retain until all 3 contextual sheets pass full Vitest + Playwright E2E coverage.

---

## 2. Recommended Implementation Sequence (FE-18G → FE-18H)

| Checkpoint | Scope | Gate |
| :--- | :--- | :--- |
| **FE-18G (Design)** | Visual design boards in Cozy Adventure style for the 6 new/updated surfaces (Task Share/Collab Sheet, Quest Share/Collab Sheet, Habit Duel/Streak Sheet, Upgraded Messenger Cards, Full-Screen Fox Event Overlay, Mobile sheets). | Visual & product-rule sign-off |
| **FE-18H (React Migration)** | 1. Add `useFoxEventOverlayStore` + `FoxEventOverlay` in `AppShell.tsx` (1-WebGL safe + reduced motion).<br>2. Add `TaskShareCollabSheet` in Task Detail/List.<br>3. Upgrade `QuestDetailPage.tsx` collaborative preview with `QuestShareCollabSheet`.<br>4. Add `HabitDuelStreakSheet` in `HabitsPage.tsx` & Messenger.<br>5. Keep `/challenges/*` routes intact as compatibility paths.<br>6. Run Typecheck, Lint, Build, Full Vitest, Playwright E2E. | All 5 quality gates green |
| **Backend Integration (INT-03+)** | Wire P0 Backend fixes (`ChallengeProgressEvent`, server-side authz/block guards, illegal transition guards) + new `TaskCollaboration`, `QuestCollaboration`, `Habit`, and `GroupStreak` APIs. | Live integration E2E pass |
