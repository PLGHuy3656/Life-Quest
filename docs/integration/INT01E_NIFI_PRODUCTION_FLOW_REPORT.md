# INT-01E — Apache NiFi 2.13.0 Production Flow Report

## Runtime Image & Packaging
- **Pinned Image:** `apache/nifi:2.13.0@sha256:bc4f695c6ae29c51b68062a16463fb4f6c93ccac8609e774d5097af0be034672`
- **Versioned Flow Definition:** `infra/nifi/flow.json` (zero secrets; sensitive parameter `lq.v2.service.token` has `"value": null`).
- **Reproducible Bootstrap:** `infra/nifi/bootstrap_flow.py` (verifies NiFi's TLS certificate via `ssl.CERT_REQUIRED`, never disables TLS verification, injects `lq.v2.service.token` and `lq.v2.ingest.url` into Parameter Context `LifeQuest Prod`, and asserts 7/7 processors `VALID` and `RUNNING`).

## Process Group: `LifeQuest Notification Production Pipeline`
| # | Processor Name | Type (`nifi-standard-nar:2.13.0`) | Role | Primary State |
| :-: | :--- | :--- | :--- | :---: |
| 1 | `1. Receive Outbox Events (ListenHTTP)` | `ListenHTTP` (`:8090`, `events/v1`) | Internal HTTP ingress from Backend Outbox Publisher | `VALID / RUNNING` |
| 2 | `2. Extract & Validate JSON Envelope` | `EvaluateJsonPath` | Extracts `eventId`, `schemaVersion`, `eventType`, `correlationId`; malformed JSON routed to DLQ | `VALID / RUNNING` |
| 3 | `3. Route Supported Schema & Event Types` | `RouteOnAttribute` | Validates `schemaVersion == 1` & supported `eventType`; unsupported routed to DLQ | `VALID / RUNNING` |
| 4 | `4. Invoke Notification V2 Materialization` | `InvokeHTTP` | POSTs envelope to `#{lq.v2.ingest.url}` with `X-LifeQuest-Service-Token: #{lq.v2.service.token}` | `VALID / RUNNING` |
| 5 | `5. Bounded Retry (Transient / 429)` | `RetryFlowFile` | Bounded retry (`max=3`) on transient 5xx/429/network failure before routing to DLQ | `VALID / RUNNING` |
| 6 | `6. Persist Dead Letter Queue (DLQ)` | `PutFile` (`/opt/nifi/dlq`) | Persists terminal/malformed/exhausted FlowFiles to persistent volume | `VALID / RUNNING` |
| 7 | `7. Operator Controlled Replay (GetFile)` | `GetFile` (`/opt/nifi/replay`) | Picks up operator-staged files for idempotent replay into `EvaluateJsonPath` | `VALID / RUNNING` |

## Live Primary Screenshot Evidence
Captured from live Primary NiFi UI (`https://127.0.0.1:45580/nifi/`):
`docs/integration/screenshots/merge04/01-primary-nifi-production-flow.png`
