# INT-01K — Academic & Engineering Evidence

## 1. Event-Driven Companion Architecture
- **Decoupled Adapter Pattern:** `MascotEventAdapter` decouples LifeQuest business domains (Gamification, Notification V2, Wardrobe, Today API) from the 3D Three.js character controller (`FoxController`), using typed semantic events (`FoxEventMap.ts`) rather than direct animation clip coupling.
- **Bounded Priority Scheduling:** `MascotRuntimeCoordinator` enforces bounded memory (`queue <= 8`, `seenIds <= 200`), deterministic priority preemption (`CRITICAL > MAJOR > IMPORTANT > NORMAL > AMBIENT`), and temporal cooldown spacing (`900ms`), preventing animation thrashing during burst Socket.IO deliveries.
- **Idempotent Timezone-Aware Lifecycle:** Business day and greeting phases are computed strictly in `Asia/Ho_Chi_Minh` via `Intl.DateTimeFormat`, eliminating client-timezone drift and ensuring at-most-once greeting playback per session phase.

## 2. Fault Isolation & Integrity Verification
- **Cryptographic Asset Pinning:** Every 3D GLB model and animation module is verified by SHA-256 checksum (`verify:mascot-gate-i`, `32/32` files) before production builds.
- **Error Boundary Containment:** `CanvasErrorBoundary` guarantees that WebGL context loss or GPU driver incompatibility degrades safely to an accessible fallback component without disrupting core productivity workflows.
