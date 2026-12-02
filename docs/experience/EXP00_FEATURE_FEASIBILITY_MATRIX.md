# LIFEQUEST — EXP-00: NINE-FEATURE FEASIBILITY MATRIX

**Date:** 2026-11-26  
**Audit Mode:** LOCAL-ONLY, READ-ONLY source inspection  
**Mascot Contract Audited:** `front-end/src/mascot/foxContract.ts` (`fox-v2/e2-anim+g1-module+g2.1-module+g3-module+i-module/f-runtime-5`, 59 clips, 32/32 Gate I SHA256 verified)

---

## 1. Executive Feasibility Matrix

| ID | Feature | UX Value | Dev Complexity | Backend Dep | Mobile Dep | Mascot Asset Dep | Privacy / Data Risk | Est. Effort | Stage |
| :-: | :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **EXP-01** | Talking Fox Mini Interaction | High | Low–Med | Low (optional) | None (Web-ready) | **EXISTS** (core clips) / PARTIAL (food/toy props) | Low | 1–2 wks | **MVP** (tap/pet/wave) / **PHASE 2** (food/toy/minigame) |
| **EXP-02** | Fox Alarm (05:00–09:00) | High | High | Medium | **CRITICAL** (native alarm) | **EXISTS** (`alarm_ring`, `wake_start`, `wake_late`, `alarm_success`, `sleep_*`) | Low | 2–3 wks | **PHASE 2** (Web active-tab only; Mobile native required for reliable alarm) |
| **EXP-03** | Advanced Task Evidence | Med | High | High | Medium (camera) | None | **High** (media/AI privacy) | 3–4 wks | **OPTIONAL / OUT OF SCOPE** (keep existing `QuestProof` boundary) |
| **EXP-04** | Cosmetic Economy | High | Medium | **EXISTS** (`rewards` + `inventory`) / PARTIAL (chat/frame categories) | None | **EXISTS** (18 Fox items) / MISSING (chat/frame art) | Low | 2 wks | **MVP** (Fox Shop + Coin) / **PHASE 2** (Chat/Frame cosmetics) |
| **EXP-05** | Fox Poses & Outfits | High | Low | **EXISTS** (`inventory` equip/unequip) | None | **EXISTS** (59 clips, 9 slots, 18 items, 6 outfits) | Low | 1 wk | **MVP** |
| **EXP-06** | Contextual / Realtime Fox Dialogue | High | Low (L1–2) / High (L3) | Low (L1–2) / High (L3 AI/TTS) | Low | **EXISTS** (`FoxDialogueEngine` + 9 JSON catalogs) | Med (L3 AI prompts) | 1 wk (L2) / 3+ wks (L3) | **MVP** (L1+L2 polish) / **PHASE 2** (L3 AI/TTS) |
| **EXP-07** | Task Recommendation | Med–High | Medium | **EXISTS** (`recommendations` route + table) | None | **EXISTS** (`task_suggestion` clip) | Med (behavioral profiling) | 1.5–2 wks | **PHASE 2** (Rule-based MVP first) |
| **EXP-08** | Task-Aware Fox Dialogue | High | Low–Med | None (client NLP) / Low (optional) | None | **EXISTS** (`FoxDialogueEngine` + `sleep_*`/`study_*`/`sports_*`) | Low–Med (sensitive health/sleep text) | 1 wk | **MVP** (Vietnamese rule & time parser) |
| **EXP-09** | Voice-to-Task | High | Med–High | High (ASR / STT service) | High (native mic/STT) | **EXISTS** (Gate I: 8 voice clips + `VoiceAssistantSheet`) | **High** (audio retention & mic consent) | 2–3 wks | **PHASE 2** |

---

## 2. Feature-by-Feature Deep Audit

### EXP-01 — Talking Fox Mini Interaction
- **Reusable Approved Assets (`foxContract.ts`):** `idle`, `happy`, `wave`, `head_pet`, `tail_touch`, `walk`, `run`, `streak_cheer`, `duo_celebrate`, `FoxTouchClassifier` (`touchClassifier.ts`), `FoxLookAtController`, `FoxFaceController`, `FoxInteractionManager`.
- **Current State:** Tap/click on Fox already works (`FoxCompanionRail.tsx` + `touchClassifier.ts` + `mascot/fox-v2/dialogues/touch.json`).
- **Gaps:** No food/toy 3D props or eating/fetch animation clips exist in Gate I (immutable — must NOT modify Gate I GLBs). Giving food or tossing a toy can be done in Phase 2 using 2D/UI overlay props (`CharOverlay.ts` / `FoxEffectsManager.ts`) paired with `happy` / `run` / `streak_cheer` clips, without altering immutable GLBs.
- **Recommendation:** Ship tap/pet/mood-reaction polish in **MVP**; defer food/toy/mini-game to **PHASE 2**.

### EXP-02 — Fox Alarm (05:00–09:00 Prompt)
- **Reusable Approved Assets (`foxContract.ts`):** `G2_BASE_CLIPS` (`alarm_ring`, `sleep_loop`) and `G2_ONE_SHOT_CLIPS` (`wake_start`, `wake_late`, `alarm_success`, `sleep_enter`, `sleep_wake`) — **100% ready in Gate G2.1!**
- **Web vs. Mobile Feasibility (Critical Honesty Boundary):**
  - **Browser (Web):** Can show the opt-in prompt (`"Bạn có muốn Fox đánh thức bạn không?"`) when creating a task between `05:00` and `09:00`, store alarm preferences, and ring **ONLY while the browser tab is open/active** (using Web Audio API + Notification API). **Browsers CANNOT guarantee background alarms when the tab/browser is closed or the device is asleep.**
  - **Native Mobile (Android `AlarmManager` / iOS `UNUserNotificationCenter` / Critical Alerts):** Required for reliable wake-up alarms. No `mobile/` codebase exists yet (`Device` table exists on Backend for future push tokens).
- **Required Safeguards:** Explicit opt-in per task + global Settings toggle, sound selector + mute option, timezone-aware scheduling (`UserSettings.timezone`), accessible one-tap emergency stop (never trap users in mandatory mini-games), optional dismiss mini-game.
- **Recommendation:** **PHASE 2** — ship Web active-tab reminder + opt-in UX clearly labeled as in-app reminder; full wake-up alarm awaits Native Mobile.

### EXP-03 — Advanced Task Evidence
- **Current State:** `Media` + `QuestProof` exist in Prisma; `proofsRoute.js` supports linking `mediaId` + `visibility` (`PRIVATE` default). No media upload endpoint, no video transcoding, no EXIF/perceptual hash deduplication, and no AI verification service exist.
- **Risks:** High storage/bandwidth costs (video), false-positive rejection frustrations (AI verification), and privacy exposure of personal photos.
- **Classification:** **OPTIONAL / OUT OF SCOPE** for MVP/Phase 2. Preserve existing `QuestProof` photo flow once Media Upload API is built in FE-14.

### EXP-04 — Cosmetic Economy
- **Backend Ready (`D:\Development\LifeQuest_Integration\backend`):** `UserGamification.coinBalance`, `CoinTransaction` (with `idempotencyKey`), `RewardItem` (`code`, `name`, `category`, `priceCoin`, `requiredLevel`, `mediaId`, `metadata`), `UserInventory` (`purchasedAt`, `equippedAt`, `quantity`), and routes `GET /rewards`, `POST /rewards/:id/purchase`, `GET /inventory`, `POST /inventory/:id/equip`, `POST /inventory/:id/unequip` **EXIST**.
- **Frontend Current State:** `WardrobePage.tsx` + `WardrobeDressingRoom.tsx` implement 2-tab Wardrobe (`Ngăn kéo` / `Hộc tủ`) and 3-column Shop (`Tiệm May Fox`) in **Preview-Only** mode (`PREVIEW ONLY`, no fabricated Coin deductions).
- **Category Split:**
  - **MVP (uses existing `RewardItem` + Gate H1/H2 GLBs):** Fox outfits (`6` sets) & Fox accessories (`18` items across `HEAD`, `FACE`, `NECK`, `BODY`, `BACK`, `HAND_LEFT`, `HAND_RIGHT`, `FEET`, `TAIL`).
  - **PHASE 2 (requires new Frontend UI renderers + `RewardItem.category` seeds + Messenger/Album integration):** Fox poses, Chat background, Chat bubble style, Chat effect, Photo frame, Avatar frame, Decorative title.
- **Distinction Rule:** Purchased decorative titles (`RewardItem` category `TITLE`) MUST be visually and structurally separated from earned Achievement Badges (`UserAchievement`).

### EXP-05 — Fox Poses & Outfits
- **Asset Inventory (Verified in `cosmeticContract.ts` & `foxContract.ts`):**
  - 9 cosmetic slots (`HEAD`, `FACE`, `NECK`, `BODY`, `BACK`, `HAND_LEFT`, `HAND_RIGHT`, `FEET`, `TAIL`)
  - 18 user-facing Gate H1/H2 cosmetic GLBs + 6 themed outfits (`Student`, `Sports`, `Explorer`, `Mage`, `Ninja`, `Tết`)
  - 59 animation clips (all compatible with skinned/socket cosmetics; `HAND_BUSY_CLIPS` automatically hides held props during contact clips)
  - 6-layer calibration (`cosmeticCalibration.ts`) + smooth torso shell (`tailoredBodyShell.ts`) already verified in FE-W01.
- **Gap:** Wiring `WardrobePage` to live Backend `GET /inventory` + `POST /inventory/:id/equip` + `POST /inventory/:id/unequip`, and syncing equipped slots into `CompanionProvider` (Dashboard Fox + Profile Fox).
- **Recommendation:** **MVP** (high value, low effort — Backend endpoints already exist on integration branch!).

### EXP-06 — Contextual / Realtime Fox Dialogue
- **Current State (`FoxDialogueEngine.ts` + `mascot/fox-v2/dialogues/*.json`):**
  - **Level 1 (Static dataset):** **EXISTS** (9 Vietnamese JSON catalogs: `dashboard`, `deadline`, `encouragement`, `idle`, `scene`, `social`, `system`, `task`, `touch`).
  - **Level 2 (Context-aware rule engine):** **EXISTS / PARTIAL** (`FoxDialogueEngine` already has priority interruption, repeat avoidance, 4s global cooldown, per-event cooldowns, deduplication, pause on typing/modal/lightbox/collapse/pageHidden, and `deadlineMonitor.ts`). Missing: Quiet Mode toggle, user frequency control, and disable-voice/dialogue toggle in `SettingsPage`.
  - **Level 3 (AI-generated dialogue + TTS):** **MISSING** — requires Backend LLM/TTS proxy, strict rate/cost caps, PII stripping, and opt-in toggle.
- **Hover Restraint:** Current scene hover (`scheduleSceneHover`, 180ms debounce) must remain strictly rate-limited with long per-event cooldowns and disabled in Quiet Mode; on mobile, replace hover with explicit tap actions.
- **Recommendation:** **MVP** for Level 2 polish (Quiet Mode + Settings controls + time-of-day/streak triggers); **PHASE 2 / OPTIONAL** for Level 3 AI + TTS.

### EXP-07 — Task Recommendation
- **Backend Ready:** `Recommendation` table (`type`, `source`, `payload`, `status: PENDING/ACCEPTED/REJECTED/EXPIRED`) + `BehaviorEvent` + `AiPlan` tables and routes `GET /api/v1/recommendations`, `POST /:id/accept`, `POST /:id/reject`, `POST /api/v1/ai-plans` **EXIST** on integration branch.
- **MVP Approach:** Deterministic rule-based engine first (e.g., carry over missed tasks from yesterday, suggest next unfinished Milestone/Epic task, suggest morning/evening habit check-in based on schedule gaps) — zero LLM cost, 100% transparent, always optional with Accept/Dismiss controls.
- **Recommendation:** **PHASE 2**.

### EXP-08 — Task-Aware Fox Dialogue
- **Example:** User creates `"Đi ngủ lúc 1 giờ sáng"` → Fox responds `"Bạn ngủ khá trễ đấy, nhớ nghỉ ngơi đầy đủ nhé!"`.
- **Feasibility:** **High & fast to ship in MVP** as a pure client-side Vietnamese rule/intent module (`taskIntentParser.ts`) feeding into `FoxDialogueEngine`:
  - Vietnamese keyword & time parser (`1 giờ sáng`, `23h`, `01:00`, `chạy bộ`, `đọc sách`, `ôn thi`, `uống nước`, `thiền`).
  - Structured metadata from the new Date & Time picker (`quickCreateTime` + `quickCreateDate`) gives exact hour/minute without brittle regex alone!
  - **Safety & Tone Guardrails:** Warm, non-judgmental phrasing only; never give medical/clinical advice; allow users to mute task-aware reactions in Settings; fallback cleanly to standard `TASK_CREATED` dialogue when intent confidence is low.
- **Recommendation:** **MVP**.

### EXP-09 — Voice-to-Task
- **Current State:** `VoiceAssistantSheet.tsx` ALREADY implements the full Gate I Fox V2 voice animation state machine (`voice_listen_start`, `voice_listening_loop`, `voice_processing`, `task_suggestion`, `task_notebook_open/write/confirm`, `voice_retry`), mic permission check (`navigator.mediaDevices.getUserMedia`), editable task title input, and strict confirmation before `POST /api/v1/quests`.
- **Gaps:**
  - **Speech-to-Text (Vietnamese ASR):** MISSING on Backend. Web Speech API (`webkitSpeechRecognition`) works inconsistently across browsers (Chrome-only, no Firefox/Safari parity); production Vietnamese STT requires a server-side ASR endpoint (e.g., Whisper / Google Cloud STT) + audio chunk upload.
  - **Date/Time extraction:** Needs Vietnamese temporal parser (`ngày mai lúc 8 giờ sáng` → `dueAt`).
  - **Privacy:** Explicit mic consent, zero audio persistence after transcription (ephemeral memory processing), clear retry/cancel flow, mandatory editable preview before save.
- **Recommendation:** **PHASE 2** (build Backend ephemeral STT endpoint + Vietnamese date/time extraction + wire into existing `VoiceAssistantSheet`).
