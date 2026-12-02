# INT-01E — Security & Privacy Report

## 1. Service-to-Service Authentication & Public Isolation
- **Nginx Reverse Proxy (`local-runtime/nginx.conf`):** Explicitly blocks `/api/v1/internal/` with HTTP `403 Forbidden` (verified live on Primary `http://127.0.0.1:45531/api/v1/internal/notifications/v2/diagnostics` -> `403`).
- **Dedicated Service Token (`outboxRoute.js`):** `/api/v1/internal/notifications/v2/*` requires `X-LifeQuest-Service-Token` verified via `crypto.timingSafeEqual`. End-user JWTs (`Authorization: Bearer ...`) are explicitly rejected with HTTP `401 INVALID_SERVICE_TOKEN` (verified in `int01eOutboxNotificationV2.test.mjs` and live on Primary `45532`).
- **NiFi Admin UI Binding:** Bound strictly to `127.0.0.1:45580:8443` (localhost-only HTTPS with Single User auth); NiFi `ListenHTTP` (`:8090`) is internal to Docker network `web` and NOT published on host ports in Primary.

## 2. Zero Secrets in Git / Flow / DLQ
- `infra/nifi/flow.json` stores `lq.v2.service.token` as sensitive with `"value": null`.
- `bootstrap_flow.py` verifies NiFi's TLS certificate using `ssl.CERT_REQUIRED` (no insecure TLS bypass).
- `sanitizeOutboxPayload()` strips passwords, JWTs, service tokens, cookies, base64 image bytes, and local filesystem paths before persisting `OutboxEvent` or `OutboxDeadLetter`.

## 3. Live ACL & Block Enforcement
- `notificationV2Service.js` re-checks `UserBlock`, private Album/Moment ACLs, and `notificationEnabled` at materialization time, preventing stale queued events from notifying blocked or revoked users.
- Production safety verified on Primary: `NODE_ENV=production`, `ALLOW_TEST_CLOCK` unset.
