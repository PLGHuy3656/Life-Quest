# LifeQuest — Parallel Agent Ownership, Shared Files & Merge Policy

**Effective After:** `MERGE-02` verified publication to `origin/develop`  
**Status:** Design & Governance Plan (Parallel Worktrees NOT yet created; pending `PARALLEL-00` authorization)

---

## 1. Proposed Parallel Tracks (Originating from Verified MERGE-02 `origin/develop`)

| Track | Agent | Proposed Worktree | Proposed Branch | Isolated QA Ports & DB |
| --- | --- | --- | --- | --- |
| **Social & Media Track** | **Antigravity** | `D:\Development\LifeQuest_Worktrees\Anti_Social` | `integration/social-media` | Web `45631`, API `45632`, DB `lifequest_anti_qa` |
| **Infrastructure & Realtime Track** | **Codex** | `D:\Development\LifeQuest_Worktrees\Codex_Infrastructure` | `integration/notification-infra` | Web `45731`, API `45732`, DB `lifequest_codex_qa` |

- **Primary Runtime (`lifequest-primary`, ports `45531`/`45532`, DB `lifequest_uat01`):** Strictly isolated from parallel QA runs. Only updated after combined develop merge + owner approval.

---

## 2. Shared High-Conflict File Ownership Rules

| Shared File / Surface | Primary Owner | Coordination Rule |
| --- | --- | --- |
| `backend/prisma/schema.prisma` & `backend/prisma/migrations/` | **Serialized via Coordinator** | Never renumber or edit existing 15 migrations. Each track uses a distinct timestamp block and reconciles sequentially on `develop`. |
| `backend/package.json` & `backend/package-lock.json` | **Serialized via Coordinator** | Declare new dependencies upfront; second-merging track regenerates lockfile cleanly against updated `develop`. |
| `backend/src/routes/index.js` | **Additive Only** | Each track mounts only its own domain router(s); no refactoring of other track's routes. |
| `backend/src/common/middleware/authenticate.js` | **Frozen Shared Core** | Single authoritative auth system. Changes require explicit cross-track contract approval. |
| `backend/src/modules/media/` | **Antigravity (Single Authoritative Media Service)** | All future Social, Messenger, Duo, Moments, Album uploads MUST reuse `LOCAL_PRIVATE_V1` + `/app/storage/media`. Codex calls MediaService contract; never duplicates upload storage. |
| `backend/src/modules/gamification/` (Reward Ledger & Heart Service) | **Antigravity** | `INT-01H.1` Heart Recovery & Shop Coin Economy owned by Antigravity. |
| `backend/src/common/events/eventBus.js` & `eventTypes.js` | **Codex (Event Contract Coordinator)** | Codex defines Notification V2 & Transactional Outbox contract (`INT-01E`); Antigravity emits approved typed events without redefining EventBus internals. |
| `docker-compose.yml` & `docker-compose.primary.yml` | **Coordinator** | Parallel QA uses separate isolated compose files/project names; canonical compose updated only on `develop` merge. |
| `front-end/src/services/api/httpClient.ts` & shared API types | **Additive Only** | Domain APIs live in dedicated files (`socialApi.ts`, `notificationsApi.ts`, `messengerApi.ts`). |
| `front-end/src/components/shell/` & shared navigation | **Antigravity (UI Shell Guardian)** | Preserves Warm Companion design system & Fox Gate I `32/32` assets. |

---

## 3. Sequential Normal-Merge Policy for Parallel Agents
1. Both agents branch from the exact same verified MERGE-02 `origin/develop` SHA.
2. Each agent works strictly in its own Git Worktree, branch, isolated QA DB, and non-conflicting Docker project/ports.
3. Each agent may normally merge relevant contributor branches into its own track branch (preserving original contributor commits — never squash/rebase).
4. Each agent commits and reports full isolated regression results.
5. One coordinator validates the **first** publication candidate and merges it into `develop` using a **normal merge commit**.
6. The **second** agent merges the updated `origin/develop` into its branch using a **normal merge**, resolves any shared-file or migration ordering deltas, and re-runs combined migration + full regression QA.
7. The second branch is normally merged into `develop`.
8. The combined `develop` candidate is deployed to Primary only after owner approval.

**Strict Prohibitions:** No simultaneous conflicting `develop` merges, no shared Primary QA DB, no concurrent writes to the same worktree, no migration checksum modification, no history rewriting.
