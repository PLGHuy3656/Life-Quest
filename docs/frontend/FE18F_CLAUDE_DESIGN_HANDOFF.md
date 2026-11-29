# LIFEQUEST — FE-18F: CLAUDE DESIGN HANDOFF (UPDATED FOR FE-18G)

**Date:** 2026-11-29 (Revised per Approved Product Rules)  
**Canonical Specs:**
- `docs/frontend/FE18F_FINAL_PRODUCT_RULES.md`
- `docs/frontend/FE18G_UPDATED_DESIGN_HANDOFF.md`
- `docs/frontend/FE18H_V2_MIGRATION_SCOPE.md`

**Design System Lock:** LifeQuest Cozy Adventure (`#F5F3EE` canvas, `#FBF7EF` paper, `#FFFFFF` surface, `#16324A` navy ink, `#F26B3A` fox coral, `#168C78` emerald teal, `#D99B1E` coin gold, `Plus Jakarta Sans`).  
**Preserve Approved Pages:** FE-13B Profile, FE-14B Album, FE-15 Shop, FE-16B Friends, FE-17B Notifications, existing Messenger shell, and existing 6-tab top navigation (NO new top-level tab).

---

## 1. Approved Screens & Components for FE-18G (Desktop 1440px / Tablet 834px / Mobile 390px)

| Board ID | Component | Approved Rules Locked in FE-18F Revision |
| :--- | :--- | :--- |
| **S1** | **Task Share / Collaborate Sheet** | Strict separation: **Share/Forward** (view/copy only, never creates shared progress or Challenge) vs **Invite to Collaborate** (2 = Duo, 3+ = Group, explicit Accept required, `PRIVATE` proof photos protected). |
| **S2** | **Jira-Like Shared Quest Project** | **`SHARED_PROJECT`** (replaces `SHARED_TEMPLATE_COPIES` — NO per-user cloning). Contains Milestones, Tasks, Assignees, Members, Roles (`OWNER`, `MAINTAINER`, `MEMBER`, `VIEWER`), Status transitions (`TODO → IN_PROGRESS → IN_REVIEW → DONE`), Due dates, Overall progress, and Review/Approval states. |
| **S3** | **Habit Duel & Duo/Group Streak Sheet** | **Habit Duel 1v1** (competitive from common start date, genuine **`DRAW`** allowed, separate from 50% Group Streak rule, no Coin wagering); **Duo Streak (`2/2`)** and **Group Streak (`ceil(N/2)` = 50% distinct members)** via sharing ≥ 1 **verified completed** Task/Habit/Quest into chat per business day (`3→2`, `4→2`, `5→3`). |
| **S4** | **Messenger Activity, Invitation & Streak Cards** | 4 unmistakably distinct card types: (1) Ordinary Message (not a card), (2) **Forwarded Activity Card** (does NOT count for streak), (3) **Verified Completed Activity Card** (`✓ Đã xác minh hoàn thành` — counts 1/member/day toward social streak, never leaks private proof photos), (4) **Collaboration / Habit Duel Invitation Card** (`Chấp nhận` / `Từ chối`) + Streak Status Card (`1/2`, `2/3 · Cần ≥ 50%`). |
| **S5** | **Fast Fox Event Overlay (`1.5–2s`)** | Global `AppShell` overlay with **`1.5–2.0s`** default auto-dismiss, always skippable (`Skip >= 44px`, `Escape`, backdrop), non-blocking navigation, event deduplication (`eventId`), FIFO queue, one-WebGL-context policy, and static `prefers-reduced-motion` fallback for `challenge_accept`, `streak_active`/`group_streak_active`/`streak_cheer`, and `streak_lost`/`group_streak_lost`. |

---

## 2. Non-Goals & Guardrails

- Do **NOT** clone Quests per user.
- Do **NOT** count ordinary chat messages or forwarded uncompleted activities toward social streaks.
- Do **NOT** apply the 50% Group Streak rule to competitive Habit Duel.
- Do **NOT** introduce Coin wagering, punitive deductions, Quest Race difficulty scores, or a 7th top-level nav tab.
- See `docs/frontend/FE18G_UPDATED_DESIGN_HANDOFF.md` for full responsive board details and unresolved Backend dependencies.
