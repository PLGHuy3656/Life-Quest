# INT-01E — Event Coverage Matrix

All durable V2 notification events use canonical dot-notation `EVENT_TYPES.*` strings, are written atomically inside the producer's Prisma transaction (`enqueueOutboxEvent(tx, ...)`), routed through Apache NiFi 2.13.0 (`ListenHTTP -> EvaluateJsonPath -> RouteOnAttribute -> InvokeHTTP`), and materialized idempotently into `Notification` (`deliveryVersion = 'V2'`, `UNIQUE (eventId, userId)`).

| Domain | Event Type (`EVENT_TYPES.*`) | Producer Service | Transactional Outbox | NiFi Routed | V2 Materialized | Realtime Socket Hint | V1 Duplicate Suppressed |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| Social / Friends | `friend.request` | `friendsService.js` | Yes | Yes | Yes | `server:notification_new` | Yes |
| Social / Friends | `friend.accepted` | `friendsService.js` | Yes | Yes | Yes | `server:notification_new` | Yes |
| Social / Friends | `social.poke` | `friendsService.js` | Yes | Yes | Yes | `server:notification_new` | Yes |
| Media / Albums | `album.shared` | `albumsService.js` | Yes | Yes | Yes | `server:notification_new` | Yes |
| Media / Moments | `moment.shared` | `albumsService.js` | Yes | Yes | Yes | `server:notification_new` | Yes |
| Achievements | `achievement.unlocked` | `achievementsService.js` | Yes | Yes | Yes | `server:notification_new` | Yes |
| Heart Recovery | `gamification.heart_recovered_coin` | `heartService.js` | Yes | Yes | Yes | `server:notification_new` | Yes |
| Collaboration / Challenges | `collaboration.*`, `challenge.*` | Existing V1 / Outbox contract ready | Contract Supported | Supported in `RouteOnAttribute` | Supported | Yes | When enabled |

## Payload Hygiene Contract
`sanitizeOutboxPayload()` strips all forbidden keys (`password`, `token`, `secret`, `authorization`, `jwt`, `imageData`, `base64`, `filePath`, `storagePath`, `cookie`) before persisting to `OutboxEvent` or transmitting to Apache NiFi.
