# LIFEQUEST — Gamification Economy V1 & Future AI-Assisted Adaptive Reward Architecture

**Status:** Active V1 Implemented (`INT-02B.2` + `INT-02C`) | Future Economy & AI Addendum (`INT-02K`) Planned / NOT YET IMPLEMENTED  
**Scope Notice:** This document strictly separates **Active V1 rules currently enforced in production code** from **Proposed Future Economy & AI-Assisted Adaptive Reward System (`INT-02K`)**. No AI provider, no dynamic multiplier, and no Streak milestone XP/Coin payouts are active in `INT-02C`.

---

## PART A — ACTIVE V1 ECONOMY (IMPLEMENTED & ENFORCED NOW)

### 1. Server-Authoritative Reward Policy V1 (`backend/src/modules/quests/rewardPolicy.js`)
All rewards are computed exclusively on the server inside `completeExecutionAtomically` (`Prisma.$transaction` + `pg_advisory_xact_lock`). Client-supplied `xpReward` or `coinReward` values are ignored.

| Priority Tier | Priority Mapping | XP Reward | Coin Reward | Notes |
|---|---|---:|---:|---|
| **LOW** (incl. Habits created via `HabitsPage`) | `0`, `3` (and validated fallback) | **10 XP** | **5 Coin** | Deterministic, priority-locked after creation |
| **MEDIUM** | `2` | **20 XP** | **10 Coin** | Deterministic, priority-locked after creation |
| **HIGH** | `1` | **30 XP** | **15 Coin** | Deterministic, priority-locked after creation |

### 2. Level Progression Formula (Active V1)
$$\text{Level} = \lfloor \text{totalXp} / 100 \rfloor + 1$$
- Unchanged across `INT-02B.2` and `INT-02C`.

### 3. Ledger & Anti-Abuse Invariants (Active V1)
- Every reward writes immutable `XpTransaction` and `CoinTransaction` entries tied to `sourceType = 'QUEST_EXECUTION'` and `sourceId = execution.id`.
- `pg_advisory_xact_lock(hashtext('quest_exec:' || questId))` serializes concurrent execution creation and completion per quest.
- Required-proof quests reject completion (`400`) when proof is missing, awarding `0 XP`, `0 Coin`, and `0 Streak`.
- Inactive schedules (`400 SCHEDULE_INACTIVE`) and invalid occurrence dates/weekdays (`400 INVALID_OCCURRENCE_DATE`) cannot create reward-eligible executions.

### 4. Streak Rules (Active V1)
- Daily qualification is atomic with `completeExecution` via `streaksService.recordQualifyingCompletion(userId, completedAt, tx)`.
- Idempotent per user business day (`UserSetting.timezone`, default `Asia/Ho_Chi_Minh`): completing multiple items on the same day never inflates `currentCount`.
- Milestone events (`[3, 7, 14, 30, 60, 100, 365]`) emit `STREAK_MILESTONE` notifications only; **no XP/Coin milestone payout is active in V1**.

---

## PART B — PROPOSED FUTURE ECONOMY (NOT IMPLEMENTED IN INT-02C)

The following items are planned for later checkpoints (`INT-02G`+) and are **not active today**:
1. **Dedicated Habit Discriminator:** Schema migration adding an explicit `isHabit` flag or `QuestKind` enum so Habit rewards can evolve independently of ordinary recurring Tasks.
2. **Streak Milestone Bonuses (`INT-02G`):** One-time idempotent milestone Coin/XP bonuses with dedicated `sourceType = 'STREAK_MILESTONE'` ledger entries.
3. **Shop & Cosmetics Sinks (`INT-02D`+):** Coin sinks for Fox V2 cosmetics, Streak Freezes, and profile titles with server-side balance checks and `CoinTransaction` debits.
4. **Daily/Weekly Soft Caps:** Diminishing returns or daily XP/Coin caps to prevent micro-task farming once open-ended reward tiers expand.

---

## PART C — ARCHITECTURE ADDENDUM: FUTURE AI-ASSISTED ADAPTIVE REWARD SYSTEM (`INT-02K`)

> **Implementation Status:** **ARCHITECTURAL SPECIFICATION ONLY — NOT IMPLEMENTED IN INT-02C.**  
> Registered roadmap checkpoint: **`INT-02K` (AI-Assisted Adaptive Reward Engine & Anti-Gaming Guardrails)**.

### 1. Problem Statement
Fixed priority tiers (`LOW / MEDIUM / HIGH`) are transparent and cheat-resistant for V1, but cannot capture true real-world effort variance (e.g., "Read 2 pages" vs "Complete 10km marathon training"). Conversely, naive LLM-scored rewards are vulnerable to prompt injection, reward inflation, latency spikes, and opaque scoring.

### 2. Core Architectural Principles for `INT-02K`
1. **Server-Authoritative Bounded Proposal Model:**
   - The AI service may only propose a **difficulty/effort classification** (`effortTier`, `confidence`, `rationale`) within strict server-enforced bounds (`[minXp, maxXp]`, `[minCoin, maxCoin]`).
   - The server's deterministic Reward Policy Engine—**never** the AI model directly—calculates final XP/Coin and writes ledger transactions.
2. **Zero Blocking on Completion Path:**
   - Classification occurs asynchronously at Quest creation/update time (or pre-completion evaluation), never blocking `POST /executions/:id/complete` on external LLM latency.
   - If the AI service times out, errors, or returns low confidence, the engine **deterministically falls back to Reward Policy V1** (`10/5`, `20/10`, `30/15`).
3. **Anti-Prompt-Injection & Anti-Farming Guardrails:**
   - Strict schema-validated structured output (JSON schema), stripped/sanitized user text, and immutable snapshot of approved reward tier upon Quest lock.
   - Server-side daily/weekly Coin & XP velocity caps, duplicate-title similarity throttling, and proof-requirement escalation for high-tier proposed rewards.
4. **Full Auditability & Ledger Transparency:**
   - Dedicated audit metadata (`policyVersion`, `aiModelVersion`, `proposedTier`, `finalTier`, `fallbackReason`) stored alongside reward decisions so every XP/Coin payout remains 100% explainable and reconcilable.
5. **Privacy & Cost Controls:**
   - Opt-in / feature-flagged rollout (`AI_ADAPTIVE_REWARDS_ENABLED=false` by default), PII scrubbing before external inference, per-user rate limiting, and caching for recurring templates.

### 3. Roadmap Registration
- **Checkpoint ID:** `INT-02K`
- **Prerequisites:** `INT-02C` (Habit/Calendar/Streak), `INT-02D`+ (Media/Proof & Economy Sinks), `INT-02G` (Streak Milestones & Telemetry Baseline).
- **Explicit Non-Goal for INT-02C:** Zero AI SDKs, zero external LLM calls, and zero schema changes are introduced in `INT-02C`.
