# LIFEQUEST — EXP-00: PRIORITIZATION & CHECKPOINT ROADMAP

**Date:** 2026-11-26  
**Scope:** Dependency-aware sequencing for Profile (FE-13), Album (FE-14), and Experience features (EXP-01..EXP-09).

---

## 1. Stage Classification

### MVP (High UX Value, Low Risk, Leverages Existing Backend/Fox Gate I Assets)
1. **EXP-05 — Fox Poses & Outfits Persistence:** Wire `WardrobePage` + `CompanionProvider` to existing Backend `GET /api/v1/inventory` and `POST /api/v1/inventory/:id/equip|unequip`.
2. **EXP-04 (Phase 1) — Fox Cosmetic Shop Economy:** Wire `Tiệm May Fox` to existing Backend `GET /api/v1/rewards` and `POST /api/v1/rewards/:id/purchase` (real Coin balance + level gating).
3. **FE-13B — Adventurer Profile (Own / Friend / Non-Friend):** Unified `/profile` and `/profile/:userId` views with distinct permission states, equipped Fox showcase, real `/achievements/me`, and Friend Request / Poke / Challenge actions.
4. **EXP-06 (L1–L2 Polish) + EXP-08 — Contextual & Task-Aware Fox Dialogue:** Add Vietnamese task-intent & time parser (e.g., late sleep, exercise, study), Quiet Mode + frequency controls in `SettingsPage`.
5. **EXP-01 (Core) — Talking Fox Interaction Polish:** Expand existing tap/pet/wave reactions using existing Gate E2/G1/G2 clips (zero GLB edits).

### PHASE 2 (Requires New Backend Modules, Media Storage, or Native Mobile)
6. **BE-MEDIA + FE-14A/B — Media Upload Pipeline & Adventure Memory Journal (Album):** Unified `/api/v1/media` presign/signed-URL service + `Album`/`AlbumItem` tables + Polaroid Grid / Timeline / Photo Detail UI with strict server-side friendship authorization.
7. **EXP-07 — Task Recommendation (Rule-Based MVP):** Wire existing `GET /api/v1/recommendations` + Accept/Reject UI powered by deterministic rules before any LLM personalization.
8. **EXP-04 (Phase 2) — Extended Cosmetics:** Chat backgrounds/bubbles/effects, Photo frames, Avatar frames, and Decorative Titles (clearly distinct from earned Achievement Badges).
9. **EXP-09 — Voice-to-Task (Live Vietnamese ASR):** Backend ephemeral Speech-to-Text endpoint + Vietnamese temporal parser wired into existing `VoiceAssistantSheet.tsx` (mandatory confirmation before save).
10. **EXP-02 — Fox Alarm:** Web active-tab reminder opt-in (`05:00–09:00` task creation prompt) + Native Mobile alarm scheduling once Mobile app exists.
11. **EXP-01 (Extended) — Feed / Toy / Mini-Game:** 2D/UI overlay interactions with Fox.

### OPTIONAL / OUT OF SCOPE (High Cost, High Risk, or Beyond Core SRS)
- **EXP-03 — Advanced Task Evidence (Video transcoding, duplicate detection, AI photo verification):** Keep standard photo `QuestProof`; defer video & AI verification.
- **EXP-06 (Level 3) — Realtime AI-Generated Dialogue & TTS:** Defer until AI budget, latency SLA, and PII redaction policies are approved.

---

## 2. Dependency-Aware Checkpoint Sequence

```
CP-A (Backend Integration Sync & Wardrobe Live)
  ├── Merge/verify Backend integration endpoints (/rewards, /inventory, /achievements, /friends)
  └── Wire EXP-05 (Equip/Unequip) + EXP-04 Phase 1 (Fox Shop Purchase)
        │
        ▼
CP-B (FE-13B Adventurer Profile — Own / Friend / Non-Friend)
  ├── Backend: viewer-aware GET /api/v1/users/:userId/profile + optional UserProfile fields
  └── Frontend: shared Adventurer Profile UI (/profile & /profile/:userId) + equipped Fox display
        │
        ▼
CP-C (EXP-06 L2 + EXP-08 + EXP-01 Core — Companion Polish)
  ├── Vietnamese task-aware dialogue parser (EXP-08)
  ├── Quiet Mode / frequency settings + non-intrusive triggers (EXP-06)
  └── Enhanced tap/pet/reaction choreography using existing Gate I clips (EXP-01)
        │
        ▼
CP-D (Unified Media Upload + FE-14 Adventure Memory Journal)
  ├── Backend: /api/v1/media (presign, signed URLs, delete policy) + Album/AlbumItem + SocialPostMedia
  └── Frontend: Cozy Scrapbook Album Grid, Timeline, Photo Detail, Quest Memories, Friend-visible Album
        │
        ▼
CP-E (Phase 2 Intelligence & Audio — EXP-07, EXP-09, EXP-02, EXP-04 P2)
  ├── Rule-based Task Recommendations UI (EXP-07)
  ├── Ephemeral Vietnamese ASR for Voice-to-Task (EXP-09)
  ├── Extended Cosmetics (Chat/Frames/Titles — EXP-04 P2)
  └── Fox Alarm Web reminder + Mobile native alarm spec (EXP-02)
```

---

## 3. Proposed SRS & ERD Changes (Separate Review Required — NOT Approved Yet)

Do **not** implement these until explicitly approved by the user:
1. **`UserProfile` schema extension:** Add `avatarMediaId`, `coverTheme`, `location`, `focusGoal`, `pinnedAchievementIds (Json)`.
2. **New Album & Social Media tables:** Add `Album`, `AlbumItem`, and `SocialPostMedia` models to `schema.prisma`, plus `/api/v1/media` and `/api/v1/albums` API specifications.
3. **`UserSettings` companion preferences:** Add `foxQuietMode (Boolean)`, `foxDialogueLevel (String)`, `alarmEnabled (Boolean)`, `alarmSound (String)`.
4. **`QuestSchedule` alarm metadata (EXP-02):** Add optional `alarmOptIn (Boolean)` and `alarmConfig (Json)`.
5. **Voice ASR endpoint (EXP-09):** Add stateless `POST /api/v1/voice/transcribe` contract with explicit zero-retention audio policy.
6. **Out-of-Scope confirmation:** Confirm **EXP-03** (video & AI evidence verification) and **EXP-06 L3** (LLM/TTS) remain excluded from current SRS baseline.
