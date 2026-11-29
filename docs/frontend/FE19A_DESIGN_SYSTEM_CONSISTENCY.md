# FE-19A — Design System Consistency Review

**Baseline tokens.** `front-end/src/styles/tokens.css` (43 custom properties) defines:

- **Colours:** `--lq-bg` #F5F3EE, `--lq-primary` / `--lq-ink` #16324A, `--lq-accent` #F26B3A, `--lq-success` #168C78, `--lq-ink-secondary` #4D6274, `--lq-danger` #C84032.
- **Radii:** 22 / 16 / 12.
- **Elevation:** 3 shadow levels.
- **Motion:** two motion durations.

**Evidence.**

- Visual findings come from FE-19A live renders (R1/R2).
- Counts come from grep over `front-end/src` (144 `.tsx`, 55 `.module.css`). Counts describe the code; they are not by themselves visual defects.

---

## 1. Summary by area

| Area | Verdict | Finding | Backlog |
|---|---|---|---|
| **Layout & spacing** | Consistent | Desktop three-column shell (rail + content + Fox panel) is stable at 1440/1280/1024. No document overflow at any viewport. | — |
| **Header / navigation (desktop)** | Consistent | Three white pills, six icon nav items, search, bell with badge, level pill, avatar. Coin pill replaced by "Lv.5" (differs from FE-13B/FE-15 boards). | P2-08 |
| **Header (mobile ≤ 833)** | **Broken** | "Đăng xuất" (x 368–480) and "Mở bảng trạng thái API" (x 488–559) laid out beyond a 375/390 viewport and clipped. Bell 38 × 38 (< 44). The reduced-motion toggle is an icon-only control next to the bell. | P1-01, P2-02 |
| **Mobile bottom nav** | Consistent | Trang chủ · Tin nhắn · (+) · Lịch · Công việc, 84 px bar. | — |
| **Tablet nav (834)** | **Inconsistent** | Floating pill: Trang chủ · Công việc · Tạo mới · Lịch · Tin nhắn. Labels wrap to two lines, icons ~10 px, order differs from mobile. | P1-03 |
| **Floating chat heads** | **Overlapping** | Avatars, close buttons and the paw button are fixed at the left edge (x ≈ 20–60). They cover filter chips, inputs and card titles at 390 and 834 on most routes. | P1-02 |
| **Typography** | Mostly consistent | Plus Jakarta Sans everywhere (90 × `font-family: inherit`). Uppercase CTAs on auth, landing and loading ("ĐĂNG NHẬP", "KIỂM TRA TRẠNG THÁI KHÔI PHỤC (CHỜ BACKEND)") vs sentence case in the app. Uppercase also used for small labels in 12 CSS modules. | P2-01 |
| **Colour & contrast** | Drift | 872 distinct hex values; frequent near-duplicates are listed in §2. Raw hex dominates: #FFFFFF × 491, #16324A × 444, #F26B3A × 280, vs 583 `var(--…)` uses. | P1-12 |
| **Cards & surfaces** | Consistent | White card, 16–22 px radius, soft shadow. Journal/pinboard variants in Album and Profile are intentional. | — |
| **Buttons** | Mostly consistent | Orange primary, teal positive, white secondary across Friends, Notifications, Shop and Work. Auth uses a separate uppercase 3D button style. 811 inline `style={{…}}` blocks (Landing 310, Profile 64, AlbumModals 53, QuestDetail 26, TaskShareCollabSheet 20) make drift likely. | P1-12, P2-01 |
| **Dialogs** | Fragmented (code) | `components/ui/Sheet.tsx` is used in 7 files; 21 files implement their own `role="dialog"` or portal. Escape, focus-trap and return-focus behaviour cannot be assumed uniform (**not executed**). | P1-13 |
| **Bottom sheets** | Consistent (seen) | Task share and Habit Duel sheets on 390 use a top radius and a sticky footer; Friends and Notifications sheets (fe16c/fe17c screenshots) match. | — |
| **Forms & inputs** | Consistent | White inputs, 12 px radius, cream labels. Settings embeds an error card inside the "Giao diện & Ngôn ngữ" form. | P2-05 |
| **Icons** | Consistent | lucide-react at 13–18 px; Fox paw custom icon. | — |
| **Empty / error / loading** | **Inconsistent copy** | Empty states use Fox V2 (Notifications, Friends, Album). Error state shows the raw "Không thể tải dữ liệu (HTTP_500) · Yêu cầu thất bại (500)" on Dashboard, Tasks, Quests, Calendar and Settings. Quests renders counts "Tất cả 2 / Cộng tác 1" next to an empty list. | P1-08 |
| **Toasts & alerts** | Consistent | Teal / navy / red toasts, inline alert boxes. | — |
| **Honesty labels** | **Too many patterns** | "DEMO", "PREVIEW", "PROTOTYPE • PENDING API", "Xem trước cục bộ", "COLLAB PREVIEW • PENDING API", "MOCK PREVIEW", "LIVE API", "Mô phỏng cục bộ (PREVIEW)…". Messenger shows four on one screen. | P1-09 |
| **Animation & reduced motion** | Implemented (code) | 20 files reference `prefers-reduced-motion`; 14 CSS files define `@keyframes`. Header toggle and `html.lq-rm` class exist. Visual verification **UNVERIFIED**. | — |
| **Fox Event Overlay** | Diverges from board | Dark radial vignette, small FoxStage, pill "Bỏ qua". FE-18G S5 proposed a cream card, countdown bar and secondary action. Copy "đang rực sáng (1/2 người hôm nay)" contradicts an unmet day. | P1-10 |

## 2. Colour drift (most frequent near-duplicates)

| Role | Token | Variants found (occurrences) | Fix |
|---|---|---|---|
| Secondary ink | `--lq-ink-secondary` #4D6274 | #5A6B7A (77), #5C6F82 (47), #4D6274 (45), #6B7885 (36), #6B7F92 (20), #667085 (19), #64748B (17) | Map to `--lq-ink-secondary` / `--lq-ink-muted`; check AA on cream |
| Accent | `--lq-accent` #F26B3A | #F26733 (35) | Replace with token |
| Accent dark / text | none | #B84317 (61), #C84B1D (27) | Add one `--lq-accent-ink` token |
| Danger | `--lq-danger` #C84032 | #B42318 (26) | Pick one |
| Paper / toolbar | none | #FBF7EF (140) | Add `--lq-paper` |
| Navy deep | none | #182640 (51) | Use `--lq-primary` or add `--lq-ink-deep` |

## 3. Places that feel like a different product

1. **Auth and forgot / reset pages.** Uppercase "Duolingo-style" 3D buttons and the "TIẾP TỤC" footer bar. Intentional for onboarding energy, but the tone differs from the in-app sentence-case buttons.
2. **Fox Event Overlay.** A dark cinematic vignette inside an otherwise cream product.
3. **Messenger embedded legacy cards.** "Lời mời Quest • Xem trước (FE-06B)", "Thử thách Đôi • DEMO" and "Thử thách Nhóm • DEMO" belong to the superseded FE-06B / FE-18C product.
4. **Tablet floating pill nav.** Visually unlike both the desktop header and the mobile bar.

## 4. Responsive summary (6 viewports)

| Check | Result | Evidence |
|---|---|---|
| Document horizontal overflow | **0 on 28 routes × 6 viewports** | R1 OV probe |
| Header collisions (mobile) | **Fail**: off-canvas buttons | Geometry probe (375/390) |
| Touch targets | Mostly ≥ 44 on mobile sheets and nav. **Fail:** bell 38 px; chip rows 32–36 px on Tasks/Quests | R1/R2 |
| Modal usability (390) | Task share and Duel sheets usable; sticky footer reachable | R2 |
| Safe areas | Bottom nav includes bottom padding. Device safe-area **UNVERIFIED** | — |
| Fox overlay visibility (390) | Fox and copy centred and readable; Skip reachable | R2 |
| Compact streak cards | Dashboard / Profile / Messenger compact cards render at 390 | R1/R2 |
| Keyboard navigation | **UNVERIFIED** (not executed) | — |
| 1280 / 1024 / 375 visuals | Overflow verified numerically only; visual **UNVERIFIED** except the 375 header | — |
