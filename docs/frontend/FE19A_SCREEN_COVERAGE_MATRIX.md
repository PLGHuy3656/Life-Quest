# FE-19A — Screen Coverage Matrix

**Snapshot:** working tree of `fix/FE` (HEAD `ed0ce02` plus uncommitted FE-16C…FE-18L), taken 2026-11-29 07:57 UTC.

**Evidence codes**

| Code | Meaning |
|---|---|
| **R1** | FE-19A live render with no Backend (hybrid mode) |
| **R2** | FE-19A live render with mocked `/api/v1` |
| **OV** | Overflow measured at 1440 / 1280 / 1024 / 834 / 390 / 375 |
| **S** | Existing repo screenshot |
| **C** | Code inspection |
| **U** | UNVERIFIED |

**Overflow:** "0" means `documentElement.scrollWidth − clientWidth ≤ 2` at all 6 viewports.

**Status values**

| Status | Meaning |
|---|---|
| FREEZE | Ready to freeze |
| POLISH | Needs listed backlog items |
| BE-BLOCKED | UI is fine; the feature depends on Backend |
| HISTORICAL | Superseded design |

## A. Public / Auth

| Route | Evidence | Overflow | Design source | Status | Notes |
|---|---|---|---|---|---|
| `/welcome`, `/index` Landing | R1 1440/390, OV, S(FE-12) | 0 | FE-12A/B/C | FREEZE | Uppercase CTA (P2-01) |
| `/loading` | R1, OV | 0 | FE-12 | FREEZE | — |
| `/login` | R1, OV | 0 | Auth handoff | FREEZE | Mock QA box is acceptable for the demo; uppercase CTA (P2-01) |
| `/register` (wizard step 1/7) | R1 step 1 only, OV | 0 | Auth handoff | FREEZE (step 1) | Steps 2–7 **U** |
| `/forgot-password` | R1, OV | 0 | Auth handoff | FREEZE | "PENDING BACKEND" box; long uppercase CTA (P2-01) |
| `/reset-password` | R1 (`?token=demo`), OV | 0 | Auth handoff | FREEZE | Same as above |

## B. Core work

| Route / surface | Evidence | Overflow | Design source | Status | Notes |
|---|---|---|---|---|---|
| `/` Dashboard | R1 (error), R2 1440/834/390, OV | 0 | Main.dc / FE-12 | POLISH | `HTTP_500` banner when API is down (P1-08); compact personal streak OK |
| `/work/tasks` | R1, R2, OV | 0 | Work Hub | POLISH | Error state (P1-08); chat heads cover chips on mobile (P1-02) |
| `/work/tasks/:taskId` Task Detail | R2 1440/834/390 | 0 | FE-18G S1 | **POLISH (P0-01)** | Share sheet has no Invite mode |
| Task share sheet `TaskShareCollabSheet` | R2 1440/834/390 | 0 | FE-18G S1 | **POLISH (P0-01)** | Tabs "Chia sẻ" / "Giữ chuỗi" |
| `/work/tasks/:id/focus` Focus | R2 1440/834/390 | 0 | FE-04 | FREEZE | Dark theme is intentional |
| `/work/habits` | R1, R2, OV, S(fe18h) | 0 | FE-18G S3 → FE-18I/J | BE-BLOCKED | Check-in disabled pending B-01 (honest banner) |
| Habit Duel sheet | R2 1440/390 | 0 | FE-18G S3 (superseded copy) | FREEZE | "Chuỗi liên tiếp dài nhất thắng"; Không cược Xu · Hòa = DRAW |
| `/work/quests` | R1, R2, OV | 0 | Work Hub | POLISH | Counts shown with an empty list on error (P1-08); sticky filter overlaps a card (P2-04) |
| `/work/quests/:questId` | R2 1440/834/390 | 0 | FE-04C | POLISH | Vocabulary (P1-07) |
| Shared Quest Project (`collab-preview-1`) | R2 1440/834/390 | 0 | FE-18G S2 | POLISH | Roadmap/Epic and `SharedQuestProjectPanel` both on one page (P1-07) |
| Quest invite sheet | C only | — | FE-18G S2 | **U** | Not opened |
| `/calendar` | R1, R2, OV | 0 | Calendar | FREEZE desktop / POLISH mobile | Mobile month grid (P2-03) |

## C. Social

| Route / surface | Evidence | Overflow | Design source | Status | Notes |
|---|---|---|---|---|---|
| `/profile` (own) | R1 1440/390, OV, S | 0 | FE-13B | POLISH | Three streak values (P1-04) |
| `/profile/:userId` | S(fe13c) only | — | FE-13B | **U** (current tree) | — |
| `/friends` | R1, OV, S(fe16c) | 0 | FE-16B | POLISH | Self listed as friend (P1-05); mutual counts (P1-11) |
| `/friends/requests` | R1, OV, S | 0 | FE-16B | FREEZE after P1-11 | — |
| `/friends/suggestions` | R1, OV, S | 0 | FE-16B | FREEZE after P1-11 | — |
| Friends dialogs (block, unfriend) | S(fe16c 05, 11) | — | FE-16B | FREEZE | Older screenshots |
| `/messages` 1:1 | R1 1440/390, OV, S | 0 | FE-06A, FE-18G S4 | **POLISH (P0-02)** | Legacy "Thử thách Đôi", "Lời mời Quest (FE-06B)" cards; self-conversation (P1-05) |
| `/messages?conv=` group | R1, R2 1440/390, OV | 0 | FE-18G S4 / FE-18I | **POLISH (P0-02)** | Legacy "Thử thách Nhóm" card; streak card OK (TASK-only copy) |
| Messenger streak card + "Xem Fox" | R2 1440/390 | 0 | FE-18I | POLISH | Copy (P1-10) |
| Fox Event Overlay | R2 1440/390 | 0 | FE-18G S5 | POLISH | Copy and backdrop (P1-10); reduced motion **U** visually |
| Floating chat window / heads | R1, R2 (heads only) | — | FE-06A.1 | POLISH | Overlaps content on mobile/tablet (P1-02); window **U** |
| `/notifications` | R1 1440/390, OV, S(fe17c) | 0 | FE-17B | POLISH | "Duo Challenge" copy and `/challenges/*` routes (P1-06) |
| Bell dropdown | R2 1440, S | — | FE-17B S1 | FREEZE | — |

## D. Album

| Route / surface | Evidence | Overflow | Design source | Status | Notes |
|---|---|---|---|---|---|
| `/album` | R1, OV, S | 0 | FE-14B | FREEZE | — |
| `/album/gallery` | R1, OV, S | 0 | FE-14B | FREEZE | — |
| `/album/timeline` | R1, OV, S | 0 | FE-14B | FREEZE | — |
| `/album/:albumId` (open book) | S(fe13c 06, 11) | — | FE-14B | **U** (current tree) | — |
| `/album/shared/:albumId` | — | — | FE-14B | **U** | — |
| Photo detail / lightbox / share dialog | S(fe13c 07, privacy confirm) | — | FE-14B | **U** (current tree) | — |

## E. Economy & cosmetics

| Route | Evidence | Overflow | Design source | Status | Notes |
|---|---|---|---|---|---|
| `/shop` | R1, OV, S | 0 | FE-15 | FREEZE | "Sắp ra mắt" tabs (P2-07) |
| `/shop/wallet` | R1, OV, S | 0 | FE-15 | FREEZE | — |
| `/shop/topup` (demo checkout) | R1, OV | 0 | FE-15 | FREEZE | Payment button disabled ("Chờ Payment API"); prices illustrative |
| `/shop/profile` (decorations) | R1, OV, S | 0 | FE-15 | FREEZE | — |
| `/wardrobe/*` | R1, OV, S | 0 | FE-15 / Wardrobe | FREEZE | 3D Fox appearance **U** (software GL) |
| `/shop/fox` | C (redirect → `/wardrobe/shop`) | — | — | FREEZE | — |

## F. Settings & system

| Route / surface | Evidence | Overflow | Design source | Status | Notes |
|---|---|---|---|---|---|
| `/settings` (preferences) | R1, R2, OV | 0 | FE-17B S4 (notifications) | POLISH | Error card inside the form; Fox rail (P2-05) |
| `/settings` (notifications section) | C | — | FE-17B S4 | **U** visually | — |
| `/challenges`, `/challenges/*` | R1, OV (→ `/work/habits` at all 6 viewports) | 0 | FE-18C (HISTORICAL) | FREEZE (redirect) | Not in navigation |
| `/preview/social-first`, `*` | C (→ `/`) | — | — | FREEZE | — |
| Mobile header (≤ 833) | R1 geometry probe | — | Shell | **POLISH (P1-01)** | Buttons at x 368–559 off-canvas; bell 38 px |
| Tablet bottom nav (834) | R2 | — | Shell | **POLISH (P1-03)** | Labels wrap; different order |

## G. Streak and Challenge rules coverage (brief §6)

| Rule | UI evidence | Result |
|---|---|---|
| Habit Duel 1v1 only, longest consecutive streak, WIN/LOSE/DRAW | Duel sheet (R2): "Chuỗi liên tiếp dài nhất thắng", "Hòa = DRAW" | **Conforms** |
| No generic Task/Quest/Group Challenge | Messenger fixtures still render group, duo and Quest challenge cards (R1) | **Violates → P0-02** |
| Personal streak compact on Dashboard/Profile; no Streak page | Dashboard and Profile compact cards (R1/R2) | Conforms. Conflicting extra numbers on Profile → P1-04 |
| Social streak Duo 2/2, Group ceil(N/2), TASK-only, inside Messenger | Group card "1/2 … Task hoàn thành (≥ 50% · 4 người)" (R2) | **Conforms** |
| Fox overlay 1.6–2.0 s, manual replay from chat, existing assets | "Xem Fox" replay (R2); FE-18L timer tests | Conforms. Copy → P1-10 |
| Share ≠ Invite; Quest is one shared project; no leaderboard | Share exists; **Invite missing** (P0-01); shared project panel exists | **Partial** |
