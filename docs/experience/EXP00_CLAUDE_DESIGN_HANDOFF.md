# LIFEQUEST — EXP-00: CLAUDE DESIGN HANDOFF BRIEFS

**Date:** 2026-11-26  
**Target Visual System:** Warm Companion / Warm Adventure (consistent with approved FE-12B Landing Page, Social-First Dashboard, Private Messenger FE-06A, and Fox Wardrobe FE-W01).

---

## 0. Shared Design Tokens & Technical Constraints (Apply to ALL 5 Briefs)

### Approved Palette & Typography
- **Canvas / Background:** Warm Cream `#F5F3EE`, Elevated Card `#FFFFFF`, Soft Warm Surface `#FCFAF6` / `#FAF6F0`
- **Primary Accent (Fox Orange):** `#F26B3A` (3D tactile shadow `#C84B1D`, accessible dark link `#B84317`, soft tint `#FFF0E6`)
- **Primary Ink (Deep Navy):** `#16324A` / `#182640`
- **Secondary Ink (Slate):** `#4D6274` / `#667085`
- **Nature / Success Accents:** Teal `#168C78` (shadow `#0F6B5B`, soft `#E3F3EF`), Habit Done Green `#2C9B63`, Habit Streak Paw `#F26B2E`, Reward Gold `#F6C85F` (ink `#7A5400`, soft `#FDF3D7`)
- **Borders:** `#EAE3D8` / `#F0E4D8` (rounded `16px–24px`, subtle dimensional shadow)
- **Typography:** `Plus Jakarta Sans` (weights 400, 600, 700, 800; Vietnamese diacritic safe)

### Existing Reusable Components
- `AppShell`, `DesktopHeader`, `PinnedTaskRail`, `FoxCompanionRail`, `PlayerStatsRail`
- `FoxCompanionView` (3D WebGL), `FoxPicture` (animated/static WebP with `prefers-reduced-motion: reduce`), `FoxSpeechBubble`
- `Sheet`, `Button`, `Chip`, `ErrorBanner`, `LoadingSkeleton`
- `WardrobeDressingRoom`, `CosmeticPreviewThumb`, `ClosetGarmentVisuals`
- `VoiceAssistantSheet`, `FoxPawPinButton`

### Official Fox V2 Asset Restrictions (STRICT)
- **Do NOT redesign Fox V2** or alter immutable Gate I GLBs (`fox_v2_anim_e2.glb`, G1.1, G2.1, G3, I, H1, H2 — 32/32 SHA256 locked).
- **Single WebGL Context Rule:** Never render two WebGL `<canvas>` elements simultaneously. On routes with a dedicated 3D Fox stage (like Wardrobe or Adventurer Profile showcase), hide `FoxCompanionRail` or use pre-rendered Fox V2 WebP assets.
- **Reduced Motion:** Every animated screen must provide a clean static state under `@media (prefers-reduced-motion: reduce)` and `html.lq-rm`.

---

## Brief 1: FE-13B — Own / Friend / Non-Friend Profile ("Adventurer Profile")

- **Concept:** Character / Fox showcase on one side; Identity, Level, XP progress, Badge collection, Quest & Streak achievements, and Album preview on the other.
- **Required Screens:**
  1. Own Profile (`/profile`) — Desktop (`1440×900`, `1280×800`, `1024×768`) & Mobile (`390×844`)
  2. Friend Profile (`/profile/:userId`, `relation = FRIEND`)
  3. Non-Friend Profile (`/profile/:userId`, `relation = NON_FRIEND` / `PENDING` / `BLOCKED`)
  4. Edit Profile Modal / Drawer (Avatar preset/upload, Cover theme, Display Name, `@handle`, Bio, Title, Pinned Badges, Privacy toggles)
- **User Flows:** View own profile → Edit profile & save → Jump to Wardrobe; Open friend from Messenger/Feed → View friend's equipped Fox, shared badges & friend-visible Album preview → Send Message / Invite Challenge / Poke / Unfriend; Open non-friend → Send/Cancel/Accept Friend Request or Block.
- **States:** Loading skeleton, Own edit-saved toast, Friend connected, Pending outgoing/incoming request, Private/Restricted non-friend lock state, Blocked state, Empty badges/album.
- **Privacy & Accessibility:** Distinct server-enforced visibility per relationship; never expose private stats or private album items to non-friends; keyboard-navigable tabs, ARIA progressbars, `>= 4.5:1` text contrast.

---

## Brief 2: FE-14A — Album / Timeline / Photo Detail ("Adventure Memory Journal")

- **Concept:** Cozy scrapbook visual theme with warm Polaroid photography frames, soft taped/pinned corners, and Quest-linked memory collections.
- **Required Screens:**
  1. Album Overview / Collection Grid (`/albums` or `/profile/albums`) — Own & Friend-visible collections
  2. Memory Timeline View (chronological scrapbook grouped by Month/Week + Quest tags)
  3. Photo Detail Lightbox / Page (full photo, caption, linked Quest/Epic badge, privacy pill `Chỉ mình tôi` / `Chỉ bạn bè` / `Công khai`, reactions/comments if shared, delete/remove action)
  4. Create/Edit Album Modal & Upload/Add-to-Album Picker (supporting safe reuse of existing `QuestProof` media)
- **User Flows:** Browse albums → Switch Grid/Timeline → Open Photo Detail → Change visibility (explicit action only) → Create Quest Memory Album → View Friend's shared Album.
- **States:** Empty journal CTA, Uploading progress, Private-only lock indicator, Friend-visible badge, Deleted source tombstone (`Ảnh gốc đã bị xóa` — never broken image icon), Access revoked after unfriend.
- **Privacy & Accessibility:** Evidence upload NEVER auto-posts to Social Feed; explicit visibility badge on every Polaroid; keyboard arrow navigation & Escape close in Photo Detail; descriptive `alt` text support.

---

## Brief 3: EXP-01 — Fox Interactive Experience (Talking Fox Mini Interaction)

- **Concept:** Playful, warm, non-intrusive interactive moments with Fox V2 inside the Companion Dock / dedicated Focus-break interaction sheet.
- **Required Screens:**
  1. Interactive Companion Stage (tap head → `head_pet`, tap tail → `tail_touch`, wave/cheer triggers, mood indicator)
  2. Mini Interaction Tray (MVP: Pet, Cheer, Pose; Phase 2: Snack/Food overlay, Toy toss, 30s quick break mini-game)
  3. Companion Quiet Mode / Settings integration
- **User Flows:** Tap Fox → Play approved Gate E2/G1 reaction + short Vietnamese speech bubble → Cooldown prevents spam; Toggle Quiet Mode → Fox stays calm and silent.
- **States:** Idle, Reacting (cooldown active), Quiet Mode, Reduced Motion (face-only reaction), WebGL Fallback (`FoxFallback`).
- **Accessibility:** Keyboard-accessible trigger buttons matching touch targets (`Enter`/`Space`), zero rapid flashing, respect `lq-rm`.

---

## Brief 4: EXP-02 — Cosmetic Shop & Customization (EXP-04 Economy)

- **Concept:** Warm boutique experience ("Tiệm May Fox") extending FE-W01 with real Coin balance, Level unlock gating, and Phase 2 personalization categories.
- **Required Screens:**
  1. Shop Catalog (Fox Outfits & Accessories — MVP; Chat Themes/Bubbles/Effects, Photo/Avatar Frames, Decorative Titles — Phase 2)
  2. Item Preview & Purchase Confirmation Modal (clear Coin price, current balance, remaining balance, Level requirement)
  3. Wardrobe / Inventory Equip Screen (Owned vs Locked vs Equipped states, independent slot management)
- **User Flows:** Browse category → Try on 3D Fox (Preview) → Check Coin/Level eligibility → Confirm Purchase → Equip immediately or store in Wardrobe.
- **States:** Affordable, Insufficient Coins (clear disabled CTA + how to earn), Level Locked (`Mở khóa ở Cấp X`), Owned, Equipped, Purchase Pending/Error (idempotent retry).
- **Privacy & Clarity:** Purchased Decorative Titles MUST carry a distinct cosmetic tag so they are never confused with earned Achievement Badges.

---

## Brief 5: EXP-03 — Fox Alarm UX (EXP-02)

- **Concept:** Gentle, encouraging morning wake-up companion powered by existing Gate G2.1 clips (`sleep_loop`, `alarm_ring`, `wake_start`, `wake_late`, `alarm_success`).
- **Required Screens:**
  1. Task Creation Opt-In Prompt (appears ONLY when task time is `05:00–09:00`: `"Bạn có muốn Fox đánh thức bạn không?"` with `Có, đặt báo thức Fox` / `Không cần`)
  2. Alarm Settings Panel (Global toggle, sound selection, mute/visual-only mode, snooze interval, optional mini-game dismissal toggle)
  3. Active Ringing Overlay (Fox `alarm_ring` animation, large accessible **Tắt báo thức** emergency stop button, Snooze button, optional quick-tap dismiss challenge)
  4. Platform Capability Notice (honest badge on Web explaining active-tab limitation vs. Native Mobile background alarm)
- **User Flows:** Create `06:30` task → Opt in → Customize sound/mute → Alarm triggers → Dismiss cleanly → Fox plays `alarm_success` + morning greeting.
- **States:** Opt-in prompt, Scheduled badge on task card, Ringing, Snoozed, Dismissed (`alarm_success`), Missed (`wake_late`), Muted/Visual-only, Web-tab-required warning.
- **Accessibility:** Always provide a high-contrast, one-tap **Emergency Stop** (`Tắt ngay`) even if mini-game dismissal is enabled; support visual-only + vibration/mute modes; timezone-locked to `UserSettings.timezone`.
