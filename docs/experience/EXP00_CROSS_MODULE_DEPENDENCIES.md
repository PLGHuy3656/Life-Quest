# LIFEQUEST — EXP-00: CROSS-MODULE DEPENDENCY MATRIX

**Date:** 2026-11-26  
**Legend:** `EXISTS` (verified in code/schema) · `PARTIAL` (exists with gaps or integration-only) · `MISSING` (not implemented) · `UNKNOWN` (requires product/architecture decision)

---

## 1. Master Dependency Matrix

| Feature | Frontend (`fix/FE`) | Backend (`LifeQuest_Integration`) | Mobile | Social | AI / Mascot | Database (`schema.prisma`) | API Contracts | SRS / ERD Alignment |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| **FE-13A/B Profile** (Own / Friend / Non-Friend) | **PARTIAL** (`ProfileBoundaryPage` + mock edit; no `:userId` route) | **PARTIAL** (`users/me` + public `users/:userId`; no viewer-aware privacy/fox) | **MISSING** | **PARTIAL** (`Friendship` routes on integration) | **EXISTS** (Fox V2 WebP & 3D) | **PARTIAL** (`UserProfile` lacks avatar/cover/goal/pins) | **PARTIAL** | **PARTIAL** (extended profile fields need SRS note) |
| **FE-14A Album & Memory Journal** | **MISSING** (boundary stub in `socialContracts.ts`) | **MISSING** (`proofs` exists; no `/media` upload or `/albums`) | **MISSING** | **PARTIAL** (`SocialPost` lacks `SocialPostMedia`) | **EXISTS** (`photo_reaction` clip) | **PARTIAL** (`Media`, `QuestProof` exist; no `Album`/`AlbumItem`) | **MISSING** | **MISSING** (proposed SRS/ERD addition) |
| **EXP-01 Talking Fox** | **PARTIAL** (tap/pet works; no feed/toy/minigame) | **EXISTS** (not required for MVP) | **MISSING** | None | **PARTIAL** (core clips exist; no food/toy props) | **EXISTS** (none needed for MVP) | **EXISTS** | **EXISTS** (within Mascot companion scope) |
| **EXP-02 Fox Alarm** | **MISSING** (date/time picker exists; no alarm opt-in/ring UI) | **MISSING** (no alarm fields on `QuestSchedule` or `UserSettings`) | **MISSING** (native alarm required) | None | **EXISTS** (`alarm_ring`, `wake_*`, `sleep_*` in G2.1) | **PARTIAL** (`QuestSchedule` + `Device` exist; no `alarmConfig`) | **MISSING** | **MISSING** (proposed SRS addition) |
| **EXP-03 Advanced Evidence** | **PARTIAL** (evidence boundary on `TaskDetailPage`) | **PARTIAL** (`QuestProof` linking only; no upload/video/AI) | **MISSING** | **PARTIAL** (`proofs/:id/share`) | **MISSING** (AI verification) | **PARTIAL** (`Media`, `QuestProof`) | **MISSING** | **OUT OF SCOPE** (requires explicit SRS expansion) |
| **EXP-04 Cosmetic Economy** | **PARTIAL** (`WardrobePage` + Shop preview-only) | **EXISTS** (`/rewards`, `/inventory`, `CoinTransaction`) | **MISSING** | **MISSING** (chat themes/frames) | **PARTIAL** (18 Fox GLBs exist; no chat/frame art) | **EXISTS** (`RewardItem`, `UserInventory`, `CoinTransaction`) | **EXISTS** (Fox shop) / **MISSING** (chat/frame render spec) | **EXISTS** (Shop/Inventory) / **PARTIAL** (Chat cosmetics) |
| **EXP-05 Fox Poses & Outfits** | **PARTIAL** (client preview works; not wired to `/inventory`) | **EXISTS** (`GET /inventory`, `POST /inventory/:id/equip`) | **MISSING** | **MISSING** (friend equipped Fox fetch) | **EXISTS** (9 slots, 18 items, 6 outfits, 59 clips) | **EXISTS** (`UserInventory.equippedAt`) | **EXISTS** | **EXISTS** |
| **EXP-06 Contextual Fox Dialogue** | **PARTIAL** (`FoxDialogueEngine` L1+L2; no Quiet Mode toggle) | **MISSING** (L3 AI/TTS) | **MISSING** | **EXISTS** (`social.json` catalog) | **EXISTS** (L1–2) / **MISSING** (L3 LLM+TTS) | **PARTIAL** (`UserSettings` lacks `foxQuietMode`/`foxVoiceEnabled`) | **MISSING** (L3) | **EXISTS** (L1–2) / **UNKNOWN** (L3 cost/policy) |
| **EXP-07 Task Recommendation** | **MISSING** | **EXISTS** (`/recommendations`, `/ai-plans`) | **MISSING** | None | **EXISTS** (`task_suggestion` clip) | **EXISTS** (`Recommendation`, `BehaviorEvent`, `AiPlan`) | **EXISTS** | **EXISTS** |
| **EXP-08 Task-Aware Dialogue** | **MISSING** (no Vietnamese intent/time parser yet) | **EXISTS** (not required for MVP) | **MISSING** | None | **EXISTS** (`FoxDialogueEngine` + G2.1 clips) | **EXISTS** (none required for MVP) | **EXISTS** | **EXISTS** (extension of Mascot dialogue) |
| **EXP-09 Voice-to-Task** | **PARTIAL** (`VoiceAssistantSheet` Gate I flow ready; no live ASR) | **MISSING** (no STT/ASR endpoint) | **MISSING** | None | **EXISTS** (Gate I: 8 voice clips) / **MISSING** (ASR) | **EXISTS** (ephemeral audio — do NOT store audio) | **MISSING** (`/voice/transcribe`) | **PARTIAL** (Gate I mascot exists; ASR backend missing) |

---

## 2. Critical Cross-Module Integration Blockers

1. **Frontend ↔ Backend Integration Sync:** `D:\Development\LifeQuest_Integration\backend` already implements 22 route modules (`/rewards`, `/inventory`, `/achievements`, `/friends`, `/feed`, `/posts`, `/recommendations`, `/notifications`, `/proofs`), whereas `D:\Development\LifeQuest_Repo\front-end` (`fix/FE`) only has API clients for 7 modules (`auth`, `users`, `goals`, `milestones`, `quests`, `schedules`, `today`). Merging/aligning the Backend integration branch unlocks **EXP-04**, **EXP-05**, **EXP-07**, and **FE-13** data immediately.
2. **Media Upload Pipeline (Shared Blocker for FE-13 Avatar, FE-14 Album, Task Evidence, Social Moments, Messenger Photos):** `Media` table exists in Prisma, but zero upload/presign/signed-URL endpoints exist on Backend. Building ONE unified `/api/v1/media` module unblocks all 5 features simultaneously.
3. **Messenger Backend Absence:** `Conversation` and `Message` models do not exist in `schema.prisma`; Messenger remains frontend-only until Backend messaging tables & realtime transport (WebSocket/SSE) are added.
4. **Habit Backend Absence:** No `Habit` table exists in `schema.prisma` (Frontend `HabitsPage` is currently an honest prototype).
5. **Mobile Platform Absence:** No `mobile/` codebase exists yet; native background alarms (**EXP-02**) and native mobile camera/mic flows depend on future Mobile project bootstrapping.
