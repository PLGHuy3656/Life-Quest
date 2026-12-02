# Final Source Reference Index

| Domain | Key Source Paths |
|---|---|
| **Backend Entry & Routes** | `backend/src/app.js`, `backend/src/routes/index.js` |
| **Database Schema & Migrations (25)** | `backend/prisma/schema.prisma`, `backend/prisma/migrations/` |
| **Core Work, Calendar & Proof Integrity** | `backend/src/modules/goals/`, `backend/src/modules/quests/`, `backend/src/modules/proofs/`, `backend/src/modules/gamification/rewardPolicy.js` |
| **Collaboration, Challenges & Group Quest RBAC** | `backend/src/modules/collaboration/`, `backend/src/modules/challenges/`, `backend/src/modules/group-quests/groupQuestRbacService.js` |
| **Social, Messenger, Albums, Shop, Wardrobe & Hearts** | `backend/src/modules/social/`, `backend/src/modules/messages/`, `backend/src/modules/albums/`, `backend/src/modules/rewards/`, `backend/src/modules/hearts/` |
| **Transactional Outbox & Notification V2** | `backend/src/modules/outbox/`, `backend/src/modules/notifications/` |
| **AI Studio (INT-01L + MERGE-05-R1)** | `backend/src/modules/ai-plans/aiProviderClient.js`, `aiPlanSchema.js`, `aiPlansService.js`, `aiPlansController.js`, `aiRateLimiter.js` |
| **Frontend Shell & Fox AI Studio Overlay** | `front-end/src/components/shell/DesktopHeader.tsx`, `FoxCompanionRail.tsx`, `front-end/src/features/ai-studio/FoxAiStudioOverlay.tsx`, `FoxAiStudioWorkspace.tsx` |
| **Frontend Mascot Runtime (INT-01K)** | `front-end/src/features/mascot/mascotRuntimeCoordinator.ts`, `MascotEventAdapter.tsx`, `CompanionProvider.tsx`, `front-end/src/mascot/` |
| **Frozen Mobile Prototype (INT-01M)** | `mobile/` (preserved untouched) |
| **Primary Deployment Config** | `D:\Development\LifeQuest_Integration\docker-compose.primary.yml`, `local-runtime/nginx.conf` |
