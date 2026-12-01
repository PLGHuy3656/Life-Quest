# INT-00R.2d — Session Revocation Report (VERIFIED)

- **Mechanism:** `socketServer.js` validates `claims.sid` against PostgreSQL `Session` (`revokedAt == null && expiresAt > now && user.status == 'ACTIVE' && user.deletedAt == null`) on:
  1. Handshake (`io.use`).
  2. Every inbound socket packet (`socket.use`, immediate disconnect on revoked session).
  3. Every outbound `emitToConversation` / `emitToUser` delivery check.
  4. Periodic background sweep (`setInterval(..., 5000)` + `expiresAt` timeout).
- **Actual Measured Revocation Delay (PostgreSQL QA `int01jAcceptance.test.mjs`):**
  - Passive disconnect after `authService.logout(refreshToken)` without sending any socket packet: **`4039 ms`** (bounded by `<= 5000 ms` sweep interval).
  - Reconnect attempt immediately after logout: rejected at handshake (`UNAUTHORIZED`).
