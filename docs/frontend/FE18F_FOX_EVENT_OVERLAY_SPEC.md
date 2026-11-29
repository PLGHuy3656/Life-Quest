# LIFEQUEST — FE-18F: FULL-SCREEN FOX EVENT OVERLAY SPECIFICATION

**Date:** 2026-11-29  
**Scope:** App-level celebratory & supportive Fox V2 Event Overlay (strictly using verified Gate I/G1/G3 contracts; zero modifications to immutable Fox Gate I sources).

---

## 1. Architecture: Single Global Coordinator

- **Mount Point:** Rendered once inside `AppShell.tsx` (as a sibling of `DashboardSheets` and `MascotEventAdapter`), driven by a single Zustand store: `useFoxEventOverlayStore`.
- **State Shape:**
  - `queue: FoxPresentationEvent[]` — FIFO queue of pending events.
  - `activeEvent: FoxPresentationEvent | null` — currently displayed event (at most 1 at a time).
  - `seenEventIds: Set<string>` — in-memory (and optional `sessionStorage`) deduplication registry guaranteeing **exactly-once** visual presentation per unique `eventId`.
- **Non-Replay Guarantee:** Navigating to `/messages`, reopening a chat thread, or switching tabs NEVER re-enqueues an already-seen `eventId`. Events are only enqueued at the exact moment a state transition occurs (e.g., `acceptInvite` succeeds, daily streak transitions to `MAINTAINED_TODAY`/`MILESTONE_REACHED`, or streak transitions to `BROKEN`).

---

## 2. One-WebGL-Context Policy & Reduced-Motion Compliance

| Environment / Setting | Rendering Strategy |
| :--- | :--- |
| **Standard Motion + WebGL Available** | When `activeEvent !== null`, `CompanionProvider` / `useUiStore` sets `overlayFoxActive = true`, which **suspends** any background `FoxCanvas` (`frameloop="never"`, `suspended={true}`) OR reuses the single active 3D stage so **never more than 1 active WebGL renderer runs at once**. On overlay dismiss, background `FoxCanvas` resumes cleanly. |
| **`prefers-reduced-motion: reduce` OR `useUiStore.reducedMotion === true`** | **Zero WebGL canvas mounted.** Renders official static `FoxStage` (`mood: 'cheer' | 'celebrate' | 'camp'`) + dialogue card + instant streak badge transition. |
| **No WebGL / Context Lost** | Gracefully falls back to `FoxFallback` / static `FoxStage` without blocking the user. |

---

## 3. Required Experiences & Verified Fox V2 Event Mapping

| Experience | Trigger Condition | Verified `FoxEventName` (`FoxEventMap.ts`) | Verified Gate I/G1/G3 Clip | Contextual Dialogue (Vi) | Side Effect on UI | Auto-Dismiss (1.5–2s Target) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **A. Invitation Accepted** | User accepts Task/Quest Project or Habit Duel/Streak invite | `CHALLENGE_ACCEPTED` | `challenge_accept` | *"Tuyệt vời! Fox sẵn sàng đồng hành cùng mọi người rồi!"* | Updates Messenger invite card + Notifications to `Đã tham gia` | `1600ms` (or `Skip`) |
| **B. Streak Maintained (Duo)** | Both Duo partners (`2/2`) share ≥ 1 verified completed activity today | `STREAK_UPDATED` / `STREAK_MILESTONE` | `streak_active` / `streak_cheer` | *"Ngọn lửa Duo ngày {N} đã bùng cháy! Giữ nhịp thật đẹp nhé!"* | Updates Messenger Duo Streak card (`🔥 {N} ngày`) | `1800ms` (or `Skip`) |
| **B2. Streak Maintained (Group)** | ≥ `ceil(N/2)` (50%) distinct group members share ≥ 1 verified completed activity today | `GROUP_STREAK_ACTIVE` / `STREAK_MILESTONE` | `group_streak_active` / `streak_cheer` | *"Cả nhóm vừa giữ vững chuỗi {N} ngày liên tiếp!"* | Updates Group chat Streak card (`🔥 {N} ngày · Tạm tính`) | `1800ms` (or `Skip`) |
| **C. Streak Lost (Duo)** | Duo misses daily `2/2` cutoff | `STREAK_LOST` | `streak_lost` (lightning extinguishes flame) | *"Ngọn lửa vừa tạm tắt — đừng lo, cùng Fox thắp lại từ Ngày 1 nhé!"* | Updates Duo Streak card to `0 ngày · Bắt đầu lại` | `2000ms` (or `Skip`) |
| **C2. Streak Lost (Group)** | Group misses daily `ceil(N/2)` cutoff | `GROUP_STREAK_LOST` | `group_streak_lost` (soft smoke) | *"Chuỗi nhóm tạm nghỉ một nhịp — cả đội cùng khởi động lại hôm nay nhé!"* | Updates Group Streak card to `0 ngày · Tạm tính` | `2000ms` (or `Skip`) |

---

## 4. Accessibility, Focus & Anti-Fatigue Rules

1. **Always Skippable:** Prominent `Bỏ qua` (Skip) button (`>= 44px` touch target on mobile) + clicking backdrop + pressing `Escape` immediately dismisses the current event and advances the queue (or closes overlay).
2. **Focus Management:** Uses `role="dialog"`, `aria-modal="true"`, `aria-live="polite"`; moves focus to the Skip button on open and restores focus to the previously focused element on close.
3. **Non-Blocking Navigation:** If the user clicks an optional secondary action (e.g., `Mở phòng chat` or `Xem chi tiết`), the overlay dismisses cleanly and navigates immediately.
4. **Anti-Repetition / Coalescing:** Maximum 3 queued events; if >3 events arrive simultaneously, coalesce lower-priority streak updates and keep the highest-priority event (matching `FoxEventMap.ts` priority scale). Fox animations **never** decide or mutate business outcomes.
