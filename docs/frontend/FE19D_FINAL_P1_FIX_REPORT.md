# FE-19D — Final P1 Fix Report (F-01 through F-04)

**Checkpoint:** FE-19D — Final Four P1 Fixes Before UI Baseline Freeze  
**Workspace:** `D:\Development\LifeQuest_Repo` (`fix/FE`, HEAD `ed0ce02`)  
**Backend (`D:\Development\LifeQuest_Integration`):** READ-ONLY (unmodified)  
**Fox Gate I Assets:** Immutable (32/32 verified against `GATE_I_FINAL_SHA256SUMS.txt`)  
**Git Write Operations:** None (no commit, push, merge, rebase, reset, or clean)

---

## 1. Summary of All Four P1 Fixes

| ID | Reproduction (Pre-Fix) | Root Cause | Fix Applied | Files Changed |
| --- | --- | --- | --- | --- |
| **F-01** | **REPRODUCED** — Sender saw `Chấp nhận / Từ chối` on their own outgoing Task Collaboration & Habit Duel invitations in Messenger and Notifications; Task Collaboration notification was categorized under `CHALLENGES`. | `acceptInvitation`/`declineInvitation` had no `actorUserId` ownership guard; `ChatTimeline` & `NotificationCardRow` checked only `status === 'PENDING'`; `inviteTaskCollaboration` used `category: 'CHALLENGES'`. | Enforced `inviterId !== actorUserId && inviteeIds.includes(actorUserId)` & `BLOCKED` checks in `acceptInvitation`/`declineInvitation`; added sender-only `cancelInvitation`; updated `ChatTimeline` & `NotificationCardRow` so sender sees `"Đã gửi · Đang chờ phản hồi"` + `"Hủy lời mời"` (NO Accept/Decline); moved Task Collaboration notification to `category: 'TASK_HABIT'`. | `socialCollaborationStore.ts`, `ChatTimeline.tsx`, `NotificationCardRow.tsx` |
| **F-02** | **REPRODUCED** — Inviting Gia Huy posted the collaboration card into `conv-minh-anh`. | `TaskShareCollabSheet` passed `selectedConvId` (default `'conv-minh-anh'`) to `inviteTaskCollaboration`; `createHabitDuel` used `opponent.conversationId` which was `undefined` for Gia Huy. | Added `ensureDirectConversation(peer)` to `messengerStore.ts` (resolves or creates exact `conv-${peer.slug}` 1:1 conversation — never falls back to another user); `TaskShareCollabSheet` & `socialCollaborationStore` resolve exact 1:1 chat for Duo (`1` invitee) and require explicit Group conversation selection (`task-collab-group-*`) for Group (`2+` invitees). | `messengerStore.ts`, `socialCollaborationStore.ts`, `TaskShareCollabSheet.tsx` |
| **F-03** | **REPRODUCED** — `ChibiFoxWidget` overlapped the Messenger composer send button at `834×1112`, `390×844`, and `375×812`. | `AppShell.tsx` rendered `<ChibiFoxWidget visible={isCalendarRoute || isMessagesRoute || isQuestDetailRoute} />` on all viewports including mobile/tablet Messenger. | Scoped Messenger chibi visibility to desktop only: `visible={isCalendarRoute || isQuestDetailRoute || (isMessagesRoute && isDesktop)}` (0 overlap with input, send, attach, safe-area, or keyboard region below `1024px`; `FoxEventOverlay` preserved with 0 extra WebGL contexts). | `AppShell.tsx` |
| **F-04** | **REPRODUCED** — Visible `"Epic"` labels remained in `QuestDetailPage` & `QuestCheckpointMap`; `SharedQuestProjectPanel` unconditionally fell back to `s.questProjects[0]` (`Chinh phục IELTS 7.0`) on unrelated Quests and rendered alongside personal task groups. | `SharedQuestProjectPanel` defaulted to `s.questProjects[0]`; `QuestDetailPage` rendered `<SharedQuestProjectPanel />` unconditionally without `questId`. | Replaced all remaining user-facing `"Epic"` strings in `QuestDetailPage.tsx` & `QuestCheckpointMap.tsx` with **`Chặng`**; added `questId` prop to `SharedQuestProjectPanel` (resolves strictly by `linkedGoalId === questId || id === questId`, renders `quest-project-empty` when unlinked — never falls back); added matching project `qproj-collab-preview-1` for `collab-preview-1`; rendered `SharedQuestProjectPanel` instead of personal task groups when a linked shared project exists. | `SharedQuestProjectPanel.tsx`, `socialCollaborationStore.ts`, `QuestDetailPage.tsx`, `QuestCheckpointMap.tsx` |

---

## 2. QA Verification Results

| Gate | Command | Result |
| --- | --- | --- |
| TypeScript | `npm run typecheck` | **PASS** (0 errors) |
| ESLint | `npm run lint --max-warnings 0` | **PASS** (0 errors, 0 warnings) |
| Production Build | `npm run build` | **PASS** (`1958 modules`, 32/32 approved Fox Gate I assets verified) |
| Full Vitest Suite | `npx vitest run` | **PASS** — **34/34 test files passed · 158/158 tests passed** (includes new `FE19D_Fixes.test.tsx` + updated `FE19B_Polish.test.tsx` & `QuestManagement.test.tsx`) |
| Playwright E2E + 6-Viewport Responsive Matrix | `npx playwright test e2e/collaboration.spec.ts e2e/notifications.spec.ts e2e/friends.spec.ts` | **PASS** — **6/6 tests passed** across `1440×900`, `1280×800`, `1024×768`, `834×1112`, `390×844`, `375×812` (0 horizontal overflow) |

### Explicit Unverified Areas (Honest Disclosure)
- Real second-account recipient-side end-to-end session against a live Backend (recipient authorization was verified deterministically in `FE19D_Fixes.test.tsx` by invoking store actions with distinct `actorUserId: 'user-giahuy'`, NOT via two live authenticated browser sessions).
- Hardware-GPU 3D WebGL rendering, physical-device safe areas, and full VoiceOver/TalkBack screen-reader pass.
- Remaining Backend dependencies `B-01..B-06` (`FE18L_REMAINING_BACKEND_DEPENDENCIES.md`) remain deferred to Backend integration.
