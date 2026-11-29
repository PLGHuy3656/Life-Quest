# FE-19A — Final Polish Backlog (input for FE-19B)

## Conventions

**Severity**

| Level | Meaning |
|---|---|
| **P0** | Blocks a core journey or creates serious confusion |
| **P1** | Material usability issue or cross-screen inconsistency |
| **P2** | Cosmetic, optional |
| **Out of Scope** | New games, poses, cosmetics or unrelated features |

**Owners:** Design = Claude Design (design tokens and boards); FE = Frontend implementation (FE-19B).

**Evidence codes**

| Code | Meaning |
|---|---|
| R1 | Live render with no Backend |
| R2 | Live render with mocked API |
| C | Code inspection |

Screenshots are in `docs/frontend/screenshots/fe19a_audit/`.

**Rule:** every fix is the smallest component-level change. No redesign, no new feature, no Backend change.

---

## P0

### P0-01 — Task Detail has no "Mời đồng hành" (invite to collaborate)

- **Route / screen:** `/work/tasks/:taskId`, `TaskShareCollabSheet`.
- **Evidence:**
  - R2 `tasksheet-share-1440.png` / `-390.png`;
  - C `TaskShareCollabSheet.tsx` L19 (`'share' | 'completed'`), L181–209 (tabs "Chia sẻ" / "Giữ chuỗi");
  - `socialCollaborationStore.ts` L424/531 `inviteTaskCollaboration` has **no component caller**.
- **Description:** The button reads "Chia sẻ / Đồng hành", but the sheet only shares a reference or shares completion for streak. There is no way to invite one or more friends (or an eligible group) to collaborate.
- **User impact:** Journey B dead end. Violates the FE-18 rule "Share is different from Invite".
- **Minimal fix:**
  - Add a third mode "Mời đồng hành" to the existing sheet. Reuse its friend/conversation picker (multi-select) and call `inviteTaskCollaboration`.
  - Show the resulting PENDING state in Task Detail. Messenger and Notifications cards already exist.
  - Keep the "Chia sẻ" and "Giữ chuỗi" modes unchanged.
- **Owners:** Design (FE-18G S1 already specifies it) / FE.
- **Acceptance criteria:**
  - Three modes are visible.
  - Inviting 1 friend → Duo; inviting 2+ friends or a group → Group.
  - Blocked users are not listed.
  - An invitation card appears in Messenger and a notification is created with the same ID.
  - Share mode still creates no collaboration.
  - Unit test plus E2E at 1440 and 390.

### P0-02 — Superseded Challenge cards still rendered in Messenger

- **Route / screen:** `/messages` (1:1 "Minh Anh"), `/messages?conv=conv-group-run`.
- **Evidence:**
  - R1 `messages-1440.png`, `messages_conv-group-run-1440.png`;
  - C `messengerFixtures.ts` L301, L379, L451, L489 (`challenge:` payloads);
  - `ChatTimeline.tsx` L176 "Lời mời Quest • Xem trước (FE-06B)".
- **Description:** The timeline shows "Thử thách 7 ngày đọc sách 20 phút" (Quest invite FE-06B), "Thử thách Đôi • DEMO · Giữ nhịp 2 phiên tập trung" and "Thử thách Nhóm • DEMO · Nhóm tích lũy 20 buổi vận động sáng".
- **User impact:** Presents Task / Group / Quest challenges that the frozen product rules removed. "Xem chi tiết" lands on the generic Habits page.
- **Minimal fix:** Remove these fixture messages, or convert them to current card types (Habit Duel invite/result, `COLLAB_INVITE`, shared completed Task). Remove the FE-06B embedded card branch if no fixture uses it.
- **Owners:** FE (content only).
- **Acceptance criteria:**
  - No string "Thử thách Nhóm", "Thử thách Đôi", "Lời mời Quest" or "FE-06B" is rendered anywhere.
  - Messenger tests updated.
  - Existing Duel and streak cards still pass.

---

## P1

### P1-01 — Mobile header: buttons off-canvas, bell under 44 px

- **Route / screen:** AppShell mobile header, all authenticated routes at ≤ 833 px.
- **Evidence:** Geometry probe at 375/390: "Đăng xuất" x 368–480 and "Mở bảng trạng thái API" x 488–559 (clipped); bell 38 × 38. C `AppShell.tsx` L189–205.
- **User impact:** No visible logout on phones. Hidden controls are still focusable off-screen.
- **Minimal fix:** At ≤ 833 px, move "Đăng xuất" and the API-status button into the avatar menu or Settings; hide them from the bar. Make the bell 44 × 44.
- **Owners:** FE.
- **Acceptance criteria:** At 375 and 390, every header control's right edge ≤ viewport width; each target ≥ 44 px; logout is reachable within 2 taps.

### P1-02 — Floating chat heads cover content on mobile and tablet

- **Route / screen:** All authenticated routes at 390, 375 and 834 (`features/messages/floating`).
- **Evidence:** R1/R2 390 and 834 screenshots (tasks, settings, profile, friends): heads at x ≈ 20–60 overlap chips, inputs and card titles.
- **User impact:** Obscures controls on the core screens.
- **Minimal fix:** Below 1024 px, either collapse heads into a single unread bubble docked above the bottom nav (right side, away from the FAB), or hide them on routes with their own Messenger entry. Respect the Settings toggle "Bong bóng chat nổi".
- **Owners:** Design (one spec line) / FE.
- **Acceptance criteria:** No overlap with any interactive element at 375, 390 or 834 on the 28 audited routes (automated `elementFromPoint` check).

### P1-03 — Tablet (834) navigation differs from mobile and labels wrap

- **Route / screen:** Shell at 834–1023 px.
- **Evidence:** R2 `tasks-834.png` (floating pill: Trang chủ · Công việc · Tạo mới · Lịch · Tin nhắn, two-line labels).
- **Minimal fix:** Use the mobile bottom bar (same order: Trang chủ · Tin nhắn · + · Lịch · Công việc) at 834, or keep the pill with `white-space: nowrap` and the same order.
- **Owners:** FE.
- **Acceptance criteria:** Same items and order at 834 and 390; no wrapped labels; targets ≥ 44 px.

### P1-04 — Profile shows three different streak numbers

- **Route / screen:** `/profile` (own).
- **Evidence:**
  - R1 `profile-1440.png`: "STREAK HIỆN TẠI 12 ngày", "5 ngày kỷ luật · Kỷ lục 12 ngày DEMO", "Chuỗi dài nhất 24 ngày".
  - C `ProfileBoundaryPage.tsx` L274/L481 use `mockStats.streakDays`, while L1072 uses `PersonalStreakCard compact`.
- **User impact:** Users cannot tell which streak is real.
- **Minimal fix:** Feed the ticket stat from the same personal-streak source (or remove the ticket stat and keep the compact card). Make "Chuỗi dài nhất" equal the card's best streak.
- **Owners:** FE.
- **Acceptance criteria:** One current value and one best value across Profile and Dashboard.

### P1-05 — Mock user identity collides with fixtures

- **Route / screen:** `/friends`, `/messages`, Habit Duel opponent picker.
- **Evidence:** R1 `friends-1440.png` lists "Minh Anh @minhanh.study"; `messages-1440.png` has a conversation titled "Minh Anh". C `mockProfileStore.ts` L111 `displayName: 'Minh Anh'`; `friendsStore.ts` L89; `messengerFixtures.ts` L8; `socialCollaborationStore.ts` L144/L297.
- **User impact:** When signed in with the mock account, the user appears as their own friend and chat partner (demo credibility issue).
- **Minimal fix:** Rename the friend / conversation fixture persona, or exclude `self.id` from the friend, conversation and opponent lists.
- **Owners:** FE (fixtures).
- **Acceptance criteria:** No self-entry in Friends, Messenger or the Duel picker for either the mock account or a credential login.

### P1-06 — Duel / challenge notifications use legacy copy and routes

- **Route / screen:** `/notifications`, bell dropdown.
- **Evidence:** R1 `notifications-1440.png` "Gia Huy mời bạn tham gia Duo Challenge"; C `notificationsStore.ts` L139–152 and L251–266 route to `/challenges/…`, which redirects to `/work/habits`.
- **User impact:** Wrong term; tapping loses the specific duel.
- **Minimal fix:**
  - Rename to "Habit Duel" ("… thách đấu Habit 1v1 …").
  - Route to `/work/habits?duel=:id`, or to `/messages?conv=:id&card=:inviteId` for invite cards.
  - Map `challenge.*` / `duo.*` events in `toUiNotification`.
- **Owners:** FE.
- **Acceptance criteria:** No "Challenge" wording in notifications; tapping opens the related duel or card in context.

### P1-07 — Quest vocabulary and dual structure

- **Route / screen:** `/work/quests`, `/work/quests/:id`, Shared Quest Project panel.
- **Evidence:** R2 `questdetail-1440.png` and `questproject-1440.png`: "Hành trình", "Quest", "Epic", "Chặng (Epic)", "Cột mốc", plus `SharedQuestProjectPanel` "Chặng 1/2…" below the roadmap.
- **User impact:** Users meet four names for the same hierarchy level, and two progress models on one page.
- **Minimal fix:**
  - Adopt one glossary: Quest (user-facing) = Hành trình; level 2 = **Chặng**; "Epic" only in developer docs.
  - On collaborative quests, show the Shared Project panel **instead of** the personal roadmap section, or collapse the roadmap under it.
- **Owners:** Design (glossary) / FE (labels and conditional render).
- **Acceptance criteria:** No visible "Epic" / "Cột mốc" on Quest screens; one progress figure per Quest.

### P1-08 — Raw technical error copy and inconsistent error states

- **Route / screen:** `/`, `/work/tasks`, `/work/quests`, `/calendar`, `/settings` when the API is unreachable.
- **Evidence:** R1 screenshots "Không thể tải dữ liệu (HTTP_500) · Yêu cầu thất bại (500)"; Quests shows "Tất cả 2 / Cộng tác 1" filter counts with no list.
- **Minimal fix:**
  - Use the shared `StateViews` error with friendly copy ("Chưa kết nối được máy chủ. Thử lại?"); keep the code in a details line only.
  - Render local demo items when they exist, or hide counts while the list is in error.
- **Owners:** FE.
- **Acceptance criteria:** No raw "HTTP_" text in primary copy; counts match the rendered rows.

### P1-09 — Too many honesty-label patterns

- **Route / screen:** Messenger, Habits, Quests, Notifications, Shop, Dashboard.
- **Evidence:** R1/R2: "PREVIEW", "DEMO", "PROTOTYPE • PENDING API", "Xem trước cục bộ", "COLLAB PREVIEW • PENDING API", "MOCK PREVIEW", "Mô phỏng cục bộ (PREVIEW)…", "Chế độ xem trước cục bộ • Chờ Messaging API" — up to four on one screen.
- **Minimal fix:**
  - One component: a small gold "Xem trước" pill next to the page title, with a tooltip explaining what is pending.
  - Per-item tags only where an item's source differs from the page.
  - Remove footers that duplicate the page pill.
- **Owners:** Design (pattern) / FE.
- **Acceptance criteria:** At most one page-level label per screen; item tags use the same component.

### P1-10 — Fox Event Overlay copy and visual alignment

- **Route / screen:** Fox Event Overlay (replay from the Messenger streak card).
- **Evidence:**
  - R2 `foxoverlay-1440.png` / `-390.png`: "Chuỗi nhóm 5 ngày đang rực sáng (1/2 người hôm nay)!" while today's status is pending.
  - C `MessengerStreakCard.tsx` L70.
  - Dark radial vignette vs the FE-18G S5 cream card.
- **Minimal fix:**
  - Choose copy by state: MAINTAINED → celebratory; PENDING → "Cả nhóm cần thêm 1 người chia sẻ Task hôm nay"; LOST → supportive.
  - Either approve the current dark stage in the Design Index, or switch the scrim to `rgba(22,50,74,.42)` with a cream card.
  - Keep the 1.6–2.0 s timing and the existing assets.
- **Owners:** Design (decision) / FE (copy).
- **Acceptance criteria:** Copy never praises an unmet day; visual matches the approved board.

### P1-11 — Mutual-friend counts shown without a verified source

- **Route / screen:** `/friends`, `/friends/requests`, `/friends/suggestions`.
- **Evidence:** R1 "4 bạn chung", "1 bạn chung"; C `FriendsHubPage.tsx` L462–465 and L656. The FE-16B rule says no invented mutual counts; Backend has no mutual-friends API.
- **Minimal fix:** Hide the mutual count unless `source === 'LIVE'`.
- **Owners:** FE.
- **Acceptance criteria:** No mutual count in demo mode.

### P1-12 — Colour and inline-style drift (token pass)

- **Route / screen:** Global CSS / TSX.
- **Evidence:**
  - C: 872 distinct hex values.
  - Secondary-ink variants #5A6B7A / #5C6F82 / #6B7885 / #6B7F92 / #667085 / #64748B.
  - Accent #F26733 alongside #F26B3A.
  - Danger #B42318 alongside #C84032.
  - Paper #FBF7EF (140 uses) has no token.
  - 811 inline style blocks.
- **Minimal fix:**
  - Add `--lq-paper`, `--lq-accent-ink` and `--lq-ink-deep`.
  - Replace near-duplicates with tokens via codemod in the most-used files first. No visual redesign.
- **Owners:** Design (token table) / FE.
- **Acceptance criteria:**
  - Each listed near-duplicate count drops to 0 outside Landing.
  - AA contrast is preserved.
  - Visual screenshots before and after are identical within tolerance.

### P1-13 — Dialog implementations fragmented

- **Route / screen:** Global.
- **Evidence:** C: 21 files implement their own `role="dialog"` / portal; the shared `components/ui/Sheet.tsx` is used in 7 files.
- **User impact:** Escape, focus trap, return focus and scroll lock may differ between dialogs. **Not executed — verify first.**
- **Minimal fix:** Run a keyboard and screen-reader pass on each dialog; route any non-conforming dialog through the shared primitive.
- **Owners:** FE.
- **Acceptance criteria:** Every dialog closes with Escape, traps focus and returns focus to its trigger (Playwright keyboard test).

---

## P2

| ID | Route / screen | Evidence | Description → minimal fix | Owner | Acceptance criteria |
|---|---|---|---|---|---|
| P2-01 | Landing, Login, Register, Forgot/Reset, Loading | R1 | Uppercase 3D CTAs differ from in-app buttons; long uppercase "KIỂM TRA TRẠNG THÁI KHÔI PHỤC (CHỜ BACKEND)" → use sentence case on auth forms (keep the landing hero if desired); shorten the CTA to "Gửi hướng dẫn" plus a note | Design / FE | Auth CTAs ≤ 3 words, sentence case |
| P2-02 | Mobile header | Geometry probe | Reduced-motion toggle is an icon-only control in the primary header → move it to Settings → Cài đặt trải nghiệm (already has "Hiệu ứng hoạt ảnh") | FE | Toggle is no longer in the mobile header |
| P2-03 | `/calendar` at 390 | R1/R2 | Month grid becomes seven narrow tall columns → default to a week/agenda view below 600 px | Design / FE | Readable day labels; ≥ 44 px day targets |
| P2-04 | `/work/quests` at 1440 | R2 | Sticky "Tìm kiếm & Lọc hành trình" panel overlaps a journey card → add bottom spacer equal to the sticky height | FE | No overlap at 1440 / 1280 / 1024 |
| P2-05 | `/settings` | R1/R2 | Error card inside the "Giao diện & Ngôn ngữ" form; Fox rail on the settings page → page-level error banner; hide the Fox rail on Settings | FE | Single error banner |
| P2-06 | `/messages` at 390 | R1/R2 | Group title truncated to "Nhóm …" by four header icons → move secondary icons into ⋯ | FE | Title ≥ 60% of the header width |
| P2-07 | `/shop` | R1 | "Tin nhắn · Sắp ra mắt", "Album · Sắp ra mắt" tabs lead nowhere → hide until available | FE | No disabled tabs |
| P2-08 | Header spec | R1 vs FE-13B/FE-15 boards | Coin pill replaced by "Lv.5" on desktop → record the current header in the Design Index (documentation only) | Design | Board updated |
| P2-09 | Post-login redirect | R1/R2 | Mock login → `/profile`; credential login → `/work/tasks` → choose one default (Dashboard `/`) | FE | Same landing for both |

## Out of Scope (record only)

- New Fox poses, animations, minigames or additional cosmetic sets.
- A standalone Streak or Challenge page.
- Group, Task or Quest challenges.
- Expanding "Phòng thử đồ 3D".
- Backend items B-01 … B-06 from `FE18L_REMAINING_BACKEND_DEPENDENCIES.md`. These remove DEMO badges, but they are not UI polish.

## Suggested FE-19B order

1. P0-01, P0-02
2. P1-01, P1-02, P1-03
3. P1-04, P1-05, P1-06, P1-08, P1-10, P1-11
4. P1-07, P1-09
5. P1-12, P1-13
6. P2 (optional)
7. Full 6-viewport E2E and screenshot pass, then freeze.
