# INT-01E — Academic & Thesis Defense Evidence

## End-to-End Architecture (Live on Primary)
```
[User Action (Task/Friend/Album/Achievement/Heart)]
        │
        ▼ (Single ACID PostgreSQL Transaction)
[Domain Table Write + OutboxEvent (PENDING)]
        │
        ▼ (Outbox Publisher: FOR UPDATE SKIP LOCKED, lease-based, no DB lock during HTTP)
[Apache NiFi 2.13.0 — LifeQuest Notification Production Pipeline]
   1. ListenHTTP (:8090 /events/v1)
   2. EvaluateJsonPath (envelope extraction; malformed -> DLQ)
   3. RouteOnAttribute (schemaVersion=1 & supported eventType; unsupported -> DLQ)
   4. InvokeHTTP (POST /api/v1/internal/notifications/v2/ingest + X-LifeQuest-Service-Token)
   5. RetryFlowFile (bounded transient/429 retry -> exhausted -> DLQ)
   6. PutFile (/opt/nifi/dlq)   |   7. GetFile (/opt/nifi/replay -> EvaluateJsonPath)
        │
        ▼ (Service-Token Auth, Live ACL/Block Check, UNIQUE (eventId, userId))
[Notification (deliveryVersion='V2') + Post-Commit Socket.IO 'server:notification_new']
        │
        ▼
[Frontend TanStack Query invalidation ('notifications') — Realtime Bell Update]
```

## Verified Runtime Artifacts
- **Correlated Live E2E `eventId` (Friend Request):** `2761c890-08c7-4de3-adc6-64c01756d816`
- **Correlated Outage-Recovery `eventId` (Friend Accept during NiFi stop/start):** `4986fc90-7571-4aae-bfd9-8282ee6e89ba`
- **NiFi DLQ Verification:** `dlqFilesVerified: 2` (malformed JSON + `schemaVersion=99`)
- **Idempotent Replay Proof:** `replayDuplicateCount: 0`
- **Live Primary NiFi Canvas Screenshot:** `docs/integration/screenshots/merge04/01-primary-nifi-production-flow.png`
- **Production NiFi Resource Footprint:** `1.085 GiB / 2 GiB` RAM, 7/7 processors `VALID` & `RUNNING`.
