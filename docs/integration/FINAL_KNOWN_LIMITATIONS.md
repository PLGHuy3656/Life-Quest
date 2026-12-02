# Final Known Limitations & Explicitly Deferred Scope

1. **AI Free-Form Chat (`Trò chuyện`):** Marked **`Đang phát triển`** in Fox AI Studio; no fabricated chat API.
2. **AI Semantic Proof Verification:** Explicitly **`ADVISORY_DEFERRED`**; deterministic anti-cheat (`SHA-256`, normalized hash, perceptual dHash, `ProofConsumption`) remains authoritative and private proof bytes are never sent to external LLMs.
3. **Mascot Runtime Format:** Production Fox V2 runs on **Three.js + `@react-three/fiber` 3D GLB** (`32/32` Gate I assets, `58` clips); no `.riv` / Rive files exist in the repository. Not all 58 clips are bound to UI events—only committed domain events mapped in `FoxEventMap.ts`.
4. **Voice Assistant / Speech-to-Text / Text-to-Speech:** Deferred; unavailable voice UI honestly discloses demo/unavailable status without faking speech recognition.
5. **Mobile Prototype (`mobile/`):** Formally frozen (`INT-01M`, PR #38, 49 `LGH206` commits, APK SHA-256 verified) as a UI prototype with mock indicators; not connected to live Backend.
6. **Deferred Features (Out of Final Scope):** Alarm mini-games, Web Push / FCM, real-money payment, Coin wagering, Responsive Web / Tablet redesign, LAN / public cloud deployment.
7. **Delivery Semantics:** Apache NiFi Outbox -> Notification V2 provides **at-least-once transport with idempotent `eventId` consumer persistence** (not exactly-once network transport).
8. **Security Scope & Key Rotation:** Automated application-level security verification completed (not a third-party pen-test certification). Owner should rotate the Gemini API key pasted in chat during MERGE-05-R1 and update local `.env.docker.local`.
