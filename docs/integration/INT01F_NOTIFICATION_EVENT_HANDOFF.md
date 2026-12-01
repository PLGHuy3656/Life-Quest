# INT-01F — Social & Friends Notification Event Handoff (For Codex Track B)

**Producer Track:** Antigravity (`integration/social-media`)  
**Consumer & Delivery Track:** Codex (`integration/notification-infra` — `INT-01E` Notification V2 & Transactional Outbox)  
**Shared Contract Reference:** `PARALLEL00_EVENT_CONTRACT_TEMPLATE.md`

> **Boundary Compliance:** INT-01F did **NOT** modify `eventBus.js`, `eventTypes.js`, or build a competing Notification V2 system. Existing Notification V1 emissions (`FRIEND_REQUEST_SENT`, `FRIEND_REQUEST_ACCEPTED`, `POKE_SENT`, `POST_REACTED`, `POST_COMMENTED`) remain active and non-blocking; Social/Friends mutations have zero synchronous dependency on NiFi.

## Domain Event Catalog for Future Transactional Outbox (`INT-01E`)

| Event Type | Actor | Authorized Recipient(s) | Resource Reference | Idempotency Key | Privacy Rules | Transaction Boundary |
| --- | --- | --- | --- | --- | --- | --- |
| `FRIENDS.REQUEST_SENT` | `requesterId` | `[receiverId]` (exclude actor) | `FRIENDSHIP:<friendshipId>` | `friends:req_sent:<friendshipId>` | Never emit if blocked; redact private profile fields | Inside `withPairLock` Prisma tx |
| `FRIENDS.REQUEST_ACCEPTED` | `receiverId` | `[requesterId]` (exclude actor) | `FRIENDSHIP:<friendshipId>` | `friends:req_accepted:<friendshipId>` | Friend-only | Inside `transitionPendingRequest` tx |
| `SOCIAL.POST_REACTED` | `actorId` | `[postOwnerId]` (exclude self-like) | `POST:<postId>` | `social:react:<postId>:<actorId>:<reactionType>` | Suppress if blocked or unfriended | Inside `createReaction` tx |
| `SOCIAL.POST_COMMENTED` | `actorId` | `[postOwnerId]` (exclude self-comment) | `POST:<postId>` / `COMMENT:<commentId>` | `social:comment:<commentId>` | Redact comment body if `redactContentInPush=true` | Inside `createComment` tx |
| `SOCIAL.POST_SHARED` | `actorId` | `[originalPostOwnerId]` (exclude self-share) | `POST:<sharedPostWrapperId>` | `social:share:<sharedPostWrapperId>` | Suppress if original post is private/blocked; never leak media bytes | Inside `sharePost` tx |
