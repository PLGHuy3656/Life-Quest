# LIFEQUEST — FE-19E: Integration Handoff Guide

**Target Branch:** `develop`  
**Frontend Baseline:** `UI Baseline v1.0` (`UI_FROZEN`)  
**Backend Reference (READ-ONLY during FE-19E):** `D:\Development\LifeQuest_Integration\backend` & `origin/develop` (`31677ba`)

---

## 1. Purpose

This document defines ownership boundaries, API contracts, and next-phase integration steps for Backend, Frontend Integration, Mobile, and QA teams starting from the frozen `develop` baseline.

---

## 2. Backend Integration Dependencies (`B-01..B-06`)

All 6 gaps below are required before removing `DEMO` / `PREVIEW` / `PROTOTYPE • PENDING API` badges from the UI:

| ID | Priority | Domain | Required Backend Contract | Frontend Store / Entrypoint to Rewire |
| --- | --- | --- | --- | --- |
| **B-01** | **P0** | Standalone Habits | `Habit` & `HabitCheckIn` Prisma models + CRUD & daily check-in endpoints (decoupled from recurring Quest). | `features/work/HabitsPage.tsx` |
| **B-02** | **P0** | Habit Duel 1v1 | Enforce `HABIT_DUEL`-only 2-participant `7/14/30d`, `FRIEND`-only & `BLOCKED` checks, 8-state transition guards, `longestConsecutiveDays`, genuine `DRAW` (remove `joinedAt ASC` tie-breaker). | `stores/socialCollaborationStore.ts`, `features/challenges/challengePrivacy.ts` |
| **B-03** | **P0** | TASK-only Social Streak | `SharedCompletedActivityEvent` endpoint verifying `Task.status === 'COMPLETED'`, sender ownership, `Asia/Ho_Chi_Minh` business-day window, Duo `2/2`, Group `ceil(N/2)`, rejecting forwarded/unverified items. | `stores/socialCollaborationStore.ts`, `features/collaboration/TaskShareCollabSheet.tsx` |
| **B-04** | **P0** | Personal Streak | Server evaluation of combined due-today Tasks + scheduled-today Habits, neutral-day handling, and post-cutoff `lockedDayKeys` anti-manipulation. | `stores/personalStreakStore.ts`, `features/collaboration/PersonalStreakCard.tsx` |
| **B-05** | **P1** | Shared Quest Project | Multi-member `SHARED_PROJECT` endpoints for milestones (`Chặng`), task assignees, role-based permissions, and member revocation. | `features/collaboration/SharedQuestProjectPanel.tsx`, `features/work/QuestDetailPage.tsx` |
| **B-06** | **P1** | Messenger & Notifications | Persistent conversations (`DIRECT` / `GROUP`), server-enforced invitation authorization (`actorUserId` cannot accept/decline own invite; sender-only cancel), embedded cards (`TASK_COLLAB_INVITE`, `HABIT_DUEL_INVITE`, `DUEL_RESULT`, `SHARED_COMPLETED_ACTIVITY`), and deep-linked notifications (`TASK_HABIT` vs `CHALLENGE`). | `stores/messengerStore.ts`, `stores/notificationsStore.ts` |

---

## 3. Non-Negotiable Product & Security Rules for Integration

1. **Competitive Challenge Boundary:** Only `HABIT_DUEL` 1v1 is competitive. Task/Quest Collaboration is cooperative (`TASK_HABIT`), and Social Streak is TASK-only (`Duo 2/2`, `Group ceil(N/2)`). Do not reintroduce Group Challenges, Quest Race, or Coin wagering.
2. **Server-Side Authorization:** Frontend enforces `actorUserId` checks in `socialCollaborationStore.ts`, but Backend MUST independently reject self-accept/self-decline, unauthorized cancellations, and blocked-user invitations.
3. **Exact Conversation Targeting:** Invitations must target the exact 1:1 conversation for `[senderId, recipientId]` (creating it if permitted) or an explicitly selected Group conversation — never fall back to an arbitrary default thread.
4. **Terminology Lock:** Use `Chặng` for Quest milestones/stages in Vietnamese UI (never `"Epic"`).
5. **Fox V2 Gate I Asset Lock:** The 32 Gate I assets under `front-end/public/models/` and single-WebGL-context lifecycle (`AppShell` rail yields to `FoxEventOverlay`) must remain intact.

---

## 4. Team Integration Ownership

| Team / Role | Immediate Next Responsibility |
| --- | --- |
| **Backend Team** | Implement `B-01..B-06` on `develop` (or feature branches off `develop`), preserve existing `origin/develop` Prisma & module work (`31677ba`), and expose OpenAPI/DTO specs. |
| **Frontend Integration** | Wire `B-01..B-06` API adapters into existing Zustand stores without altering frozen UI layouts or tokens; remove `DEMO`/`PROTOTYPE` badges only per-verified endpoint. |
| **QA / Release** | Run full Vitest + Playwright suite against live Backend staging once endpoints land, and track optional P2 polish items separately from integration defects. |
