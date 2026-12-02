# Final Contributor Source Retention Matrix

| Contributor | Retained Approved Source | Hardened / Superseded | Deferred / Unapproved (Excluded) |
|---|---|---|---|
| **TV1 (Backend)** | Express API, Prisma schema & core migrations, Auth/JWT, Goals/Milestones/Quests/Schedules/Today, Gamification, Rewards | Hardened reward policy (`rewardPolicy.js`), proof anti-cheat, Heart recovery, Outbox V2, Group Quest RBAC | — |
| **TV2 (Mobile)** | Entire `mobile/` Capacitor/React UI prototype, Android project, mock indicators, frozen APK (`d3db4199...6fe5`) | Preserved untouched (`0` modifications after `INT-01M`) | Live Backend integration for Mobile (frozen) |
| **TV3 (Social & AI)** | Friends, Social Posts, Notifications, `AiPlan` & `Recommendation` models/modules | Upgraded to PostgreSQL Messenger (`INT-01J`), Social Streak/Collab (`INT-01I`), NiFi Outbox V2 (`INT-01E`), real Gemini `aiProviderClient.js` + atomic Apply Plan (`INT-01L`) | `aiLocalFallback.ts`, `proofVerificationService.ts` (`ADVISORY_DEFERRED`), Coin wagering & audio (`feat/duo-social-audio`) |
| **TV4 (Frontend & Mascot)** | React/Vite/TS Web App, Design System, Work/Calendar/Album/Shop/Wardrobe/Messenger UI, Three.js Fox V2 (`32/32` Gate I assets, `58` clips) | Added `mascotRuntimeCoordinator.ts`, live Wardrobe sync, `FoxAiStudioOverlay.tsx` | Voice ASR/TTS, Responsive/Tablet redesign |
