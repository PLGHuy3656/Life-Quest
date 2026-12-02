# INT-01K — Asset & Animation Matrix

## 1. Verified Gate I Asset Inventory
- **Contract Version:** `fox-v2/e2-anim+g1-module+g2.1-module+g3-module+i-module/f-runtime-5`
- **Verification Script:** `npm run verify:mascot-gate-i` (`front-end/scripts/verify-mascot-gate-i.mjs`)
- **Total Approved Gate I Assets:** **32 GLB/manifest files** verified byte-for-byte via SHA-256 against `GATE_I_FINAL_SHA256SUMS.txt`.

## 2. Verified Animation Modules (58 Clips Total)
| Module | Scope | Verified Clips / Role |
|---|---|---|
| `E2` (Core Rig) | Base skeleton, idle, walk, tap, mood, fallback reactions | Core idle loop, ambient variations, base greeting, tap/petting, reduced-motion posture |
| `G1.1` (Quest / Reward / Streak) | Task/Quest completion, XP/Coin rewards, streak milestones, level up, streak loss | `QUEST_COMPLETED`, `TASK_COMPLETED`, `HABIT_CHECKED_IN`, `STREAK_MILESTONE`, `LEVEL_UP`, `ACHIEVEMENT_UNLOCKED`, `STREAK_LOST` |
| `G2.1` (Daily Life) | Study/Focus, Sports, Wake/Alarm, Sleep, Cooldown | `STUDY_STARTED`, `STUDY_COMPLETED`, `SPORTS_STARTED`, `SPORTS_COMPLETED`, `SLEEP_ENTERED`, `SLEEP_ENDED`, `COOLDOWN_STARTED` |
| `G3` (Challenge / Social) | Duo/Group Challenge invites, victories, draws, group streak, cheering | `CHALLENGE_INVITED`, `CHALLENGE_ACCEPTED`, `CHALLENGE_WON`, `CHALLENGE_LOST`, `DUO_CELEBRATION`, `GROUP_VICTORY`, `GROUP_STREAK_ACTIVE`, `GROUP_STREAK_LOST` |
| `I` (Voice / Assistant) | Voice/assistant acknowledgement and clear states | `TASK_CREATED`, voice listening/thinking/clear transitions |

## 3. Cosmetic GLB Assets (H1 + H2)
- **Cosmetic Contract:** `fox-v2/h1-cosmetics-1+h2-library-1` (`front-end/src/mascot/cosmetics/cosmeticContract.ts`)
- **Slots (9 canonical):** `HEAD`, `FACE`, `NECK`, `BODY`, `BACK`, `HAND_LEFT`, `HAND_RIGHT`, `FEET`, `TAIL`.
- **Default Slot Mesh Hiding:** Equipping `NECK` hides `FOX_Scarf_*`; equipping `BACK` hides `FOX_Backpack` to prevent double-rendering.
- **No Fabricated Clips:** Every `play` step in `FoxEventMap.ts` is statically typed to `FoxOneShotClip` derived from verified GLB contracts.
