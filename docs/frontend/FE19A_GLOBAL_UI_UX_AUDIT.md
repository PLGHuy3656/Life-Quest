# LIFEQUEST — FE-19A: Global UI/UX Audit & Design System Consistency Review

**Date:** 2026-11-29
**Checkpoint:** FE-19A (audit and documentation only)
**Repository:** `D:\Development\LifeQuest_Repo`. Branch `fix/FE`, HEAD `ed0ce02`, plus an uncommitted working tree (21 modified and about 50 untracked files, covering the FE-16C → FE-18L work).
**Design Index:** https://claude.ai/artifact/CK868s2E91d2Qv4dyZSNTQ (new page "FE-19A · Global UI/UX Audit")
**Companion documents:**
- `FE19A_SCREEN_COVERAGE_MATRIX.md`
- `FE19A_DESIGN_SYSTEM_CONSISTENCY.md`
- `FE19A_USER_JOURNEY_REVIEW.md`
- `FE19A_FINAL_POLISH_BACKLOG.md`

No React, Backend, Prisma, Docker, PostgreSQL or Fox Gate I file was modified. No Git write operation was performed; only read commands (`git status`, `git log`, `git branch`) were run.

---

## 1. Method and evidence

| Evidence | How it was obtained | Limits |
|---|---|---|
| **Live render of the current working tree** | Snapshot of `front-end/` (excluding `node_modules`, `dist`, `test-results`) and `mascot/fox-v2/dialogues` taken at 07:57 UTC. Served with `vite` dev (hybrid data mode) and captured with Playwright Chromium. | Mock session only. **No Backend was running.** |
| Run 1 — "no Backend" | 28 routes × 6 viewports. `scrollWidth − clientWidth` measured on every combination; screenshots at 1440 and 390. Mock login used `mock-login-btn`. | Shows what users see when the API is unreachable. |
| Run 2 — "mocked API" | The same `/api/v1/**` route fulfilment used in `e2e/work.spec.ts`. Covers Dashboard, Tasks, Task Detail and its share sheet, Focus, Quests, Quest Detail, Shared Quest Project, Calendar, Settings, Habit Duel sheet, bell dropdown, Messenger group streak and Fox overlay, at 1440, 834 and 390. | Data is synthetic. |
| Header geometry probe | Bounding boxes of the mobile header buttons at 375 and 390. | — |
| Static code inspection | `router.tsx`, shell components, collaboration and streak stores, fixtures, CSS token usage (grep counts). | Code inspection alone is **not** treated as visual verification. |
| Existing screenshots | `docs/frontend/screenshots/fe13c_fe14c`, `fe15b_shop`, `fe16c_friends`, `fe17c_notifications`, `fe18c_challenges` (obsolete), `fe18h_v2_collaboration`, `messenger/screenshots`. | Older than the working tree. |
| Product rules | `FE18F_FINAL_PRODUCT_RULES.md`, `FE18I_STREAK_REDESIGN_REPORT.md`, `FE18K_*`, `FE18L_*`, plus the FE-19A brief §6. | Where FE-18G and FE-18I/K disagree, **the brief §6 and FE-18I/K win**. |

Audit screenshots were copied to `docs/frontend/screenshots/fe19a_audit/`.

---

## 2. Overall assessment

**Verdict: the baseline is cohesive and close to freezable. It is not freeze-ready until 2 P0 items and a small set of P1 shell items are fixed.**

### What is consistent
- **Look and feel.** The Cozy Adventure language holds across almost every authenticated screen:
  - cream canvas, white rounded cards and the three-pill desktop header;
  - the navy segmented capsule, orange primary and teal "positive" actions;
  - Plus Jakarta Sans and official Fox V2 imagery.
- **The strongest, most coherent surfaces:** Friends, Notifications, Album, Shop/Wallet/Top-up and Wardrobe.
- **No layout breakage.** Zero document-level horizontal overflow on all 28 routes at all 6 viewports.
- **Legacy routes.** `/challenges` and `/challenges/*` correctly redirect to `/work/habits`, and no Challenge Hub appears in navigation.

### What breaks the "one product" feeling
1. **Shell on small screens.**
   - The mobile header lays out "Đăng xuất" and the API-status button off-canvas: x = 368–480 and 488–559 on a 375/390 viewport.
   - Floating chat heads sit on top of page content on every mobile and tablet route.
   - The tablet (834) nav is a floating pill whose labels wrap onto two lines, in a different item order from the mobile bar.
2. **Superseded Challenge content still present.**
   - Messenger fixtures still render "Thử thách Nhóm", "Thử thách Đôi" and "Lời mời Quest • Xem trước (FE-06B)" cards.
   - Notifications still say "Duo Challenge" and deep-link to `/challenges/:id`, which silently lands on Habits.
3. **Collaboration journey gap.** Task Detail has no way to **invite** collaborators.
   - The sheet offers only "Chia sẻ" and "Giữ chuỗi".
   - `socialCollaborationStore.inviteTaskCollaboration` exists but has no UI caller.
4. **Conflicting numbers and identity.**
   - The own Profile shows three different streak values: 12 days ("Streak hiện tại"), 5 days ("ngày kỷ luật") and 24 days ("Chuỗi dài nhất").
   - The mock user "Minh Anh" also appears as a friend, a conversation and a duel opponent.
5. **Honesty labels have become noise.** Many screens stack three or four DEMO / PREVIEW / PENDING API / Xem trước cục bộ labels. Raw "HTTP_500" errors appear whenever the API is unreachable.

### Heuristic scores (0–5, whole product)

| Criterion | Score | Evidence for anything below 4 |
|---|---|---|
| Discoverability | 3 | No Task invite entry (P0-01). Logout off-canvas on mobile (P1-01). The reduced-motion toggle is an unlabeled icon in the mobile header (P2-02). |
| Clarity | 3 | Quest vocabulary mixes Hành trình / Quest / Epic / Chặng / Cột mốc (P1-07). "HTTP_500" errors (P1-08). Fox copy says "rực sáng" when the day is 1/2 (P1-10). |
| Consistency | 3 | Tablet vs mobile nav (P1-03). Uppercase auth CTAs vs sentence case in the app (P2-01). 7 secondary-ink greys, 2 oranges, 3 reds (P1-12). |
| Feedback | 4 | Toasts, busy and error states are present. Fox overlay message contradicts state (P1-10). |
| Error prevention | 4 | Duel and streak guards are solid. Quests shows filter counts with an empty list (P1-08). |
| User control | 4 | Skip, Escape and backdrop dismiss all exist. Chat heads cover controls on mobile (P1-02). |
| Accessibility | 3 | Mobile bell is 38 px (< 44). 21 custom dialog implementations vs one shared `Sheet` (P1-13). Keyboard and screen-reader behaviour **not executed (UNVERIFIED)**. |
| Cognitive load | 2 | Label density (P1-09). Two parallel structures on the collaborative Quest Detail (P1-07). Three streak numbers on Profile (P1-04). |
| Efficiency | 3 | Notification → duel lands on the generic Habits page (P1-06). Logout on mobile needs Settings (P1-01). |
| Emotional engagement | 5 | Fox, journal and pinboard visuals, Landing and Wardrobe are distinctive and warm. |

---

## 3. Screens ready to freeze

These are freezable as-is or with P2 polish only:

- **Public:** Landing `/welcome`, `/index`; Loading; Login; Forgot / Reset password (P2-01 casing only).
- **Friends** `/friends`, `/friends/requests`, `/friends/suggestions` — after P1-05 and P1-11 fixture/copy fixes.
- **Notifications:** `/notifications` and the bell dropdown — after P1-06.
- **Album:** `/album`, `/album/gallery`, `/album/timeline`.
- **Shop:** `/shop`, `/shop/wallet`, `/shop/topup`, `/shop/profile` (P2-07); Wardrobe `/wardrobe`.
- **Work and planning:** Calendar (desktop); Focus Mode `/work/tasks/:id/focus`; Habits list and Habit Duel sheet.

## 4. Screens that need final polish

| Screen / area | Why | Backlog item |
|---|---|---|
| Task Detail + share sheet | No invite entry | P0-01 |
| Messenger 1:1 and group | Legacy Challenge cards; streak copy | P0-02, P1-10 |
| App shell, mobile and tablet | Header off-canvas; chat heads overlap; tablet nav | P1-01, P1-02, P1-03 |
| Profile (own) | Conflicting streak numbers | P1-04 |
| Quest Detail / Shared Quest Project | Terminology; dual structure | P1-07 |
| Dashboard / Tasks / Quests / Calendar / Settings error state | Raw HTTP codes; empty list next to non-zero counts | P1-08 |
| Fox Event Overlay | Copy vs state; backdrop differs from approved design | P1-10 |
| Calendar (mobile) | Cramped month grid | P2-03 |
| Settings | Fox rail and error card inside the "Giao diện" form | P2-05 |

## 5. Design vs implementation mismatches

| Design Index board | Implementation | Resolution |
|---|---|---|
| FE-18C Challenge Hub, Wizard, Group detail (and `screenshots/fe18c_challenges`) | Removed in FE-18K; routes redirect | Mark the boards **HISTORICAL / SUPERSEDED**. Do not implement. |
| FE-18G S1 — Task: Share vs **Invite** in one dialog | Sheet tabs are "Chia sẻ" / "Giữ chuỗi"; no invite UI | Implement the invite mode (P0-01). |
| FE-18G S3 — Habit Duel counts *qualifying days*; social streak counts Task/Habit/Quest shares | Duel = **longest consecutive streak**; social streak = **TASK only** (FE-18I/K, brief §6) | FE-18G S3/S4 copy is **superseded**. Code is correct. Annotate the boards. |
| FE-18G S4 — "Việc đã xác minh" card shows a Habit contributing | TASK-only | Same as above. |
| FE-18G S5 — cream card overlay with countdown bar | Dark radial vignette, small FoxStage, "Bỏ qua" pill | Align tokens (scrim, card) or approve the current design (P1-10). |
| FE-17B N17-S4 "Thử thách sẽ có ở FE-18" sheet | Habit Duel exists; the notification still routes to `/challenges/:id` | Route to Habits with the duel focused (P1-06). |
| FE-16B — mutual friends shown only when verified | "4 bạn chung", "1 bạn chung" rendered from fixtures | Hide, or label as a sample (P1-11). |
| FE-13B/FE-15 header — gold "480 Tiệm" coin pill | Desktop shows a "Lv.5" pill; mobile shows a "Tiệm" pill | Accept as current, or add one note to the header spec (P2-08). |

## 6. Recommended FE-19B minimal polish plan

The plan is component-level only. It adds no new features, pages, poses or cosmetics. Detail is in `FE19A_FINAL_POLISH_BACKLOG.md`.

1. **Batch A — Journey blockers (P0-01, P0-02).**
   - Add the "Mời đồng hành" mode to `TaskShareCollabSheet`, wired to the existing `inviteTaskCollaboration`.
   - Remove or replace the legacy challenge fixtures and the "Lời mời Quest (FE-06B)" embedded card.
2. **Batch B — Shell on small screens (P1-01, P1-02, P1-03).**
   - Mobile header overflow and 44 px targets.
   - Chat-head safe zone or auto-collapse.
   - Tablet nav labels and order.
3. **Batch C — Truth and copy (P1-04, P1-05, P1-06, P1-08, P1-09, P1-10, P1-11).**
   - One streak source on Profile; fixture identities; notification routes.
   - Friendly error copy; one DEMO label pattern; Fox copy.
4. **Batch D — Tokens (P1-12, P1-13), with no visual redesign.** Collapse colour drift onto existing tokens and route dialogs through the shared primitives.
5. **Batch E — P2 items**, only if time remains.
6. **Then** run E2E across all 6 viewports, take visual screenshots of every route, and **freeze**.

## 7. Unverified areas (explicit)

- **Backend-connected behaviour.** No Backend ran. Every state was either "API unreachable" or synthetic `/api/v1` mocks.
- **Other viewports.** 1280×800, 1024×768 and 375×812 were checked **numerically only** (overflow). They were not visually inspected, except the 375 header geometry. 834×1112 was inspected for the Run 2 routes only.
- **Keyboard and screen readers.** Navigation, focus order, focus return and screen-reader output were **not executed**.
- **`prefers-reduced-motion`.** The visual result was not captured; it was asserted from code and FE-18L tests only.
- **Fox 3D canvas.** Captured in software-GL / `nowebgl` fallback. The 3D Fox appearance on real GPUs is unverified.
- **Not opened at all:**
  - Album photo detail / lightbox and the share dialog;
  - `/album/:albumId` and `/album/shared/:albumId`;
  - Register wizard steps 2–7;
  - Quest invite sheet;
  - Task completion → "Giữ chuỗi" share flow end-to-end;
  - Habit check-in (disabled by design, B-01);
  - Messenger image lightbox and the floating chat window.
- **Physical devices.** Safe-area insets and Windows font rendering were not tested.
- **SRS.** No SRS document was found under `docs/` in the repo, so SRS conformance is **UNVERIFIED**.
- **Snapshot age.** The working tree may have changed after the 07:57 UTC snapshot.
