# INT-01K — Mascot Runtime QA Report

## 1. Automated Verification Results
- **Mascot Vitest Suite (`npx vitest run src/features/mascot/`):** **5/5 files, 23/23 tests PASS**:
  - `src/features/mascot/mascotRuntimeCoordinator.test.ts` (4 tests): priority ordering, bounded queue cap (`MAX_QUEUE_SIZE = 8`), `eventId` deduplication, `Asia/Ho_Chi_Minh` time-of-day phases (`morning`/`noon`/`afternoon`/`sleep`), and domain notification mapping.
  - `src/features/mascot/MascotIntegration.test.tsx` (5 tests): WebGL jsdom fallback, `CanvasErrorBoundary` isolation, `html.lq-rm` reduced-motion sync, authoritative level sync, Gate I event dispatch, and repeated mount/unmount controller lifecycle cleanup.
  - `src/features/mascot/dialogue/FoxDialogueEngine.test.ts` (10 tests): dialogue selection and cooldown rules.
  - `src/features/mascot/ChibiFoxWidget.test.tsx` (2 tests): widget rendering and interaction.
  - `src/features/mascot/FoxSpeechBubble.test.tsx` (2 tests): overhead speech bubble visibility, Escape and click dismissal.
- **TypeScript Typecheck (`npm run typecheck`):** PASS (0 errors).
- **ESLint (`npm run lint`):** PASS (0 errors).
- **Gate I SHA-256 Asset Integrity (`npm run verify:mascot-gate-i`):** PASS (`32/32` assets verified).

## 2. Reduced Motion & Resilience
- Reduced-motion preference (`useUiStore.reducedMotion`) toggles `html.lq-rm` and switches `FoxEventMap` steps to `reducedMotionSteps`.
- WebGL unavailability or Canvas runtime exceptions degrade gracefully into `FoxFallback` without impacting sibling application routes.
- Real browser visual verification and screenshots are executed as part of combined `MERGE-05` QA (`docs/integration/screenshots/merge05/`).
