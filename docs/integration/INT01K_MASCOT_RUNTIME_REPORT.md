# INT-01K — Mascot Runtime Report

## 1. Runtime Technology & Honest Architecture Disclosure
- **Actual Production Runtime:** **Three.js (`three@0.170.0`) + `@react-three/fiber@8.17.14`** rendering the approved **Fox V2 3D GLB** character (`fox-v2/e2-anim+g1-module+g2.1-module+g3-module+i-module/f-runtime-5`).
- **Rive / `.riv` Disclosure:** There are **zero `.riv` or Rive runtime files** in the repository, and `D:\Development\LifeQuest_Assets` does not exist on disk. All approved 3D Fox V2 assets are tracked and synced via `front-end/scripts/sync-mascot-assets.mjs` from `mascot-v2-gate-i` and SHA-256 verified against `GATE_I_FINAL_SHA256SUMS.txt` (`32/32` assets).
- **Non-Blocking Isolation:** The 3D WebGL canvas is wrapped inside `CanvasErrorBoundary` with an accessible `FoxFallback` when WebGL is unavailable (e.g., headless/jsdom or GPU context loss). Mascot errors never block Dashboard, Tasks, Habits, Quests, Calendar, Messenger, or Album workflows.

## 2. INT-01K Runtime Additions
- **Bounded Priority Queue Coordinator (`front-end/src/features/mascot/mascotRuntimeCoordinator.ts`):**
  - Bounded queue (`MASCOT_MAX_QUEUE_SIZE = 8`) sorted by descending priority (`CRITICAL=60 > MAJOR=50 > IMPORTANT=30 > NORMAL=20 > AMBIENT=10`), FIFO within identical priority, tail-dropping lowest-priority items under burst load.
  - Bounded `eventId` deduplication (`MAX_SEEN_EVENT_IDS = 200`) preventing duplicate animation replays from Socket.IO reconnects or repeated events.
  - Cooldown spacing (`900ms`) between sequential queued reactions.
- **Time-of-Day Policy (`Asia/Ho_Chi_Minh`):**
  - Phases: `morning` (05:00–10:59), `noon` (11:00–13:59), `afternoon` (14:00–21:59), `sleep` (22:00–04:59).
  - Deduplicated per `(businessDay, phase)` in `sessionStorage` (`lq.mascot.greeted.<YYYY-MM-DD>:<phase>`).
  - Emits `APP_GREETING` on mount once per phase and enqueues `SLEEP_ENTERED` during night sleep hours.
- **Realtime Domain Bridge (`front-end/src/features/mascot/MascotEventAdapter.tsx`):**
  - Subscribes to committed Notification V2 / Socket.IO events bridged via `window` custom event `lifequest:notification_new` (emitted by `messengerSocket.ts` on `server:notification_new`), with full cleanup on unmount.
  - Syncs authoritative user level from live `GET /api/v1/today` and fires `LEVEL_UP` strictly on upward level transitions (never on initial page load).
- **Live Wardrobe Cosmetic Sync (`front-end/src/features/mascot/CompanionProvider.tsx` + `front-end/src/services/api/shopApi.ts`):**
  - Hydrates `persistedCosmetics` from live `GET /api/v1/inventory?isEquipped=true` and listens to `lq:wardrobe-changed` dispatched by `shopApi.equipItem`, `shopApi.unequipItem`, and `shopApi.saveLoadout`.
  - Sets `equipmentPersistenceStatus = isLiveAuth ? 'LIVE' : 'PENDING_API'`.
