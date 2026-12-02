# INT-01L — Academic & Engineering Evidence

## 1. Untrusted LLM Output Containment
- Large Language Model outputs are treated identically to untrusted external user input: every generated plan passes through deterministic structural validation (`aiPlanSchema.js`), cardinality bounds (`<= 8` milestones, `<= 40` quests), and server-authoritative reward recomputation (`rewardPolicy.js`), eliminating prompt-injection reward inflation attacks.

## 2. Transactional Integrity & Concurrency Safety
- Applying an AI plan to LifeQuest's domain model (`Goal -> Milestone -> Quest -> QuestSchedule`) executes inside a single PostgreSQL ACID transaction guarded by a Compare-And-Swap (`updateMany` on `status IN ('DRAFT','ACCEPTED') -> 'APPLIED'`). This guarantees both atomicity (all-or-nothing) and idempotency under network retries or concurrent UI double-clicks.

## 3. Honest Degradation & Privacy by Design
- Rather than masking missing credentials with deceptive client-side stub generators, the backend surfaces explicit `CONFIG_REQUIRED` readiness and `503 AI_PROVIDER_NOT_CONFIGURED`. Private proof media remain isolated inside the local anti-cheat pipeline (`SHA-256`, perceptual dHash, `ProofConsumption`).
