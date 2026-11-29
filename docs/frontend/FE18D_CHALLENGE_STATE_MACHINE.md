# LIFEQUEST — FE-18D: CHALLENGE & DUO STATE MACHINE AUDIT

**Date:** 2026-11-29  
**Scope:** Exact comparison of Backend Prisma enums/transitions vs Frontend FE-18C state machine, including illegal transitions and race conditions.

---

## 1. Enum Comparison (Backend vs Frontend)

| Domain | Backend Prisma Enum (`schema.prisma`) | Frontend FE-18C (`challengeTypes.ts`) | Alignment Notes |
| :--- | :--- | :--- | :--- |
| **Challenge Status** | `UPCOMING`, `ACTIVE`, `COMPLETED`, `CANCELLED` | `PENDING_INVITE`, `UPCOMING`, `ACTIVE`, `COMPLETED`, `FAILED`, `CANCELLED`, `EXPIRED` | `PENDING_INVITE` is a **member** status (`INVITED`) in BE, not a Challenge status. `FAILED` and `EXPIRED` do NOT exist in BE `ChallengeStatus`. |
| **Challenge Member** | `INVITED`, `ACCEPTED`, `DECLINED`, `LEFT`, `COMPLETED` | `inviteStatus`: `ACCEPTED`, `PENDING`, `DECLINED`, `LEFT` + `viewerMembership`: `ACTIVE`, `INVITED`, `DECLINED`, `LEFT`, `REVOKED` | FE maps BE `INVITED` → `PENDING` on participant row; lacks `COMPLETED` member status. |
| **Duo Status** | `PENDING`, `ACTIVE`, `COMPLETED`, `DISBANDED` | Unified into `ChallengeStatus` (`mode: 'COOP_DUO'`) | BE uses `DISBANDED` when declined, left, or expired (48h). |
| **Duo Member** | `INVITED`, `ACCEPTED`, `DECLINED`, `LEFT` | Same as Challenge participant | Aligned conceptually. |

---

## 2. State Transition Matrix (Challenge)

| Current State | Trigger / Action | Expected Valid Next State | Backend Actual Behavior | Frontend FE-18C Actual Behavior |
| :--- | :--- | :--- | :--- | :--- |
| *(none)* | Create Challenge (`startAt > now`) | `UPCOMING` | `UPCOMING` (`challengesRepository.js:66`) | **`ACTIVE` (Mismatch — P1)** |
| `UPCOMING` | Cron `now >= startAt` | `ACTIVE` | `ACTIVE` (`challengeJobs.js:22-29`) | Static fixture only |
| `UPCOMING` / `ACTIVE` | Invited user accepts | Member `ACCEPTED` | `ACCEPTED` (`challengesService.js:165`) | `ACTIVE` + Member `ACCEPTED` |
| `UPCOMING` / `ACTIVE` | Invited user declines | Member `DECLINED` | `DECLINED` (`challengesService.js:180`) | `viewerMembership: 'DECLINED'` |
| `UPCOMING` / `ACTIVE` | Member leaves | Member `LEFT` | `LEFT` (`challengesService.js:106`) | `viewerMembership: 'LEFT'` → `PERMISSION_REVOKED` |
| `UPCOMING` / `ACTIVE` | Organizer cancels | `CANCELLED` | `CANCELLED` (`challengesService.js:70`) | `CANCELLED` |
| `ACTIVE` | Cron `now >= endAt` | `COMPLETED` (atomic lock) | `COMPLETED` + rank/rewards (`challengeJobs.js:50-165`) | Manual `completeChallengeDemo` |

---

## 3. Documented Illegal Transitions & Edge Cases

| # | Illegal Transition / Edge Case | Backend (`challengesService.js` / `duosService.js`) | Frontend (`challengesStore.ts`) | Severity |
| :--- | :--- | :--- | :--- | :--- |
| 1 | **Accepting after Cancellation / Completion** | **ALLOWED (BUG):** `acceptInvitation` (`:159-171`) only checks `member.status === 'INVITED'`, never `challenge.status`. | **ALLOWED (BUG):** `acceptInvite` only checks `viewerMembership === 'INVITED'`, not `status`. | **P0 (BE) / P1 (FE)** |
| 2 | **Re-inviting an already `ACCEPTED` member** | **ALLOWED (BUG):** `inviteMember` (`:142`) runs `upsert` with `{ status: 'INVITED' }`, **demoting** an active participant back to `INVITED`! | Not exposed in UI. | **P0 (BE)** |
| 3 | **Reopening `COMPLETED` or `CANCELLED` via update** | **ALLOWED (BUG):** `updateChallenge` (`:46-57`) accepts any `status` in Joi enum (`UPCOMING\|ACTIVE\|COMPLETED\|CANCELLED`). | Not exposed in UI. | **P0 (BE)** |
| 4 | **Cancelling an already `COMPLETED` challenge** | **ALLOWED (BUG):** `deleteChallenge` (`:60-72`) sets `CANCELLED` without checking `status !== 'COMPLETED'`. | **ALLOWED (BUG):** `cancelChallenge` checks `isViewerOrganizer`, not `status !== 'COMPLETED'`. | **P1** |
| 5 | **Accepting a `DISBANDED` / expired Duo invite** | **ALLOWED (BUG):** `acceptDuoInvitation` (`duosService.js:73-97`) checks `member.status === 'INVITED'`, never `duo.status === 'PENDING'`. | Handled via `status` guard needed in FE. | **P1 (BE)** |
| 6 | **Duplicate invitations** | `Duo`: `createDuo` allows creating unlimited duplicate `PENDING` duos with the same partner. `Challenge`: `inviteMember` overwrites existing row. | `createChallenge` allows duplicate Duo invites to the same partner. | **P1** |
| 7 | **Joining an active challenge without invite** | **ALLOWED (BUG):** `joinChallenge` (`:75-97`) lets any authenticated user join any `UPCOMING`/`ACTIVE` challenge and resets `progress: 0` if `LEFT`. | Not exposed in UI (invite-only). | **P0 (BE)** |
| 8 | **Rejecting after acceptance** | **BLOCKED (GOOD):** `declineInvitation` requires `member.status === 'INVITED'`. | **BLOCKED (GOOD):** `declineInvite` requires `viewerMembership === 'INVITED'`. | Verified OK |
| 9 | **Race condition on Result Finalization** | **MITIGATED (GOOD):** `challengeJobs.js:52-62` uses `updateMany({ where: { id, status: 'ACTIVE' }, data: { status: 'COMPLETED' } })` inside `$transaction` + `idempotencyKey` on rewards. | Local single-threaded Zustand store. | Verified OK |
| 10 | **Invitation expiry (Challenge vs Duo)** | **Duo:** 48h expiry (`duoJobs.js:42-73`). **Challenge:** No invitation expiry job exists (stale `INVITED` rows stay `INVITED` even after `endAt`). | No expiry timer in FE demo. | **P1** |
| 11 | **Participant minimum at start** | **UNENFORCED:** `challengeJobs.js:22-29` activates a Challenge even if only 1 member (the creator) accepted. | Wizard enforces `>= 1` peer (Duo) or `>= 2` peers (Group) at creation, not at start. | **P1** |
