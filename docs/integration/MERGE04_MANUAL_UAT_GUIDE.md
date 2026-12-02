# MERGE-04 — Owner Manual UAT Guide

**Primary Web App:** `http://127.0.0.1:45531`
**Primary Apache NiFi UI (Localhost-only HTTPS):** `https://127.0.0.1:45580/nifi/` (credentials stored locally in `D:\Development\LifeQuest_Integration\.env.docker.local` under `PRIMARY_NIFI_USERNAME` / `PRIMARY_NIFI_PASSWORD`)
**Primary pgAdmin:** `http://127.0.0.1:45535`

## Recommended Owner UAT Flows
1. **Historical Notification Preservation:**
   - Sign in on `http://127.0.0.1:45531` and open the Notification bell.
   - Confirm existing historical notifications and read states are preserved without UI regression.
2. **Live End-to-End Outbox -> Apache NiFi -> Notification V2 -> Realtime Bell:**
   - Open two browser sessions (Account A & Account B).
   - From Account A, send a Friend Request / Poke / Share an Album or Moment to Account B (or trigger a Heart Recovery / Achievement).
   - Observe Account B's Notification bell updating in realtime (`server:notification_new`) with **zero duplicate notifications**.
3. **Inspect Live Apache NiFi 2.13.0 Pipeline:**
   - Open `https://127.0.0.1:45580/nifi/` (accept local self-signed TLS warning) and log in.
   - Double-click `LifeQuest Notification Production Pipeline` and verify all 7 processors are `RUNNING` (green) with live `In / Out` FlowFile counters incrementing as events occur.
4. **Verify Public Isolation:**
   - Visit `http://127.0.0.1:45531/api/v1/internal/notifications/v2/diagnostics` in browser -> confirm **403 Forbidden**.
5. **Regression Spot-Check:**
   - Confirm Album/Media (`43/43` files), Shop/Wardrobe/Achievements, Sidebar `+1 Heart` Coin purchase, Tasks/Habits/Quests, and Messenger continue working smoothly.

## Next Step After UAT
- **If ACCEPTED:** Authorize MERGE-04 normal-merge publication to `origin/develop`.
- **If Issues Found:** Report concrete items; `origin/develop` and `origin/main` remain untouched.
