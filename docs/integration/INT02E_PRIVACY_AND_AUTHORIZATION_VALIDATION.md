# INT-02E — Privacy, Authorization & Account Isolation Validation

**Checkpoint:** `INT-02E` (LOCAL-ONLY Integration)

---

## 1. Backend Authorization Matrix (Server-Enforced)

Verified end-to-end in `backend/tests/integration/friendsAndSocial.test.mjs` and `front-end/e2e-live/friends-social.live.spec.ts`:

| Actor Relationship to Owner (User A) | `PRIVATE` Post | `FRIENDS` Post | `PUBLIC` Post | React / Comment on `FRIENDS` | Delete A's Post | Delete B's Comment | Search User A |
|---|---|---|---|---|---|---|---|
| **User A (Owner)** | `200` | `200` | `200` | `200`/`201` (self-notif excluded) | `200` | `200` (post owner) | Excluded (self) |
| **User B (Accepted Friend)** | `403` | `200` | `200` | `200`/`201` | `403` | `200` (author) | `200` (`ACCEPTED`) |
| **User B (After Unfriend)** | `403` | **`403` (revoked)** | `200` | `403` | `403` | `403` | `200` (`NONE`) |
| **User C (Unrelated)** | `403` | `403` | `200` | `403` | `403` | `403` | `200` (`NONE`, no email) |
| **User D (Blocked — either direction)** | `403` | `403` | **`403` (blocked)** | `403` | `403` | `403` | **Hidden (`0` results)** |

---

## 2. Security Defects Found & Fixed During Phase 0 Audit

1. **`blockUser` on non-friends created `PENDING` instead of `BLOCKED`** (`friendsService.js`) -> **FIXED** (`createBlockedFriendship`).
2. **`BLOCKED` users could still view/interact with `PUBLIC` posts and appear in `/feed` & `/friends/search`** (`socialService.js`, `socialRepository.js`, `friendsRepository.js`) -> **FIXED** (bidirectional `BLOCKED` check before `PUBLIC` in `ensureCanViewPost` & `notIn: blockedUserIds` in `findFeedPosts` & `searchUsers`).
3. **Email enumeration in `GET /friends/search`** (`friendsRepository.js`) -> **FIXED** (removed `email` from search `OR` filter).
4. **`removeReaction` lacked `ensureCanViewPost`** (`socialService.js`) -> **FIXED**.
5. **Simultaneous bidirectional friend-request race (`A->B` + `B->A`)** (`friendsService.js`) -> **FIXED** via canonical `pg_advisory_xact_lock`.

---

## 3. `UserSettings.privacyMode` Honest Scope Disclosure

- `GET/PATCH /api/v1/users/me/settings` persists `privacyMode` (`PUBLIC` | `FRIENDS` | `PRIVATE`) per user (verified in Scenario G, [10-privacy-settings.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int02e/10-privacy-settings.png)).
- **Actual Backend enforcement:** Post-level visibility is enforced per post via `SocialPost.visibility` (`FRIENDS` by default). `UserSettings.privacyMode` is persisted as the user's profile privacy preference, while direct post access is governed by `SocialPost.visibility` + `Friendship` + `BLOCKED` rules. This distinction is documented transparently rather than overstating `privacyMode` as retroactively overriding per-post visibility.

---

## 4. Account Isolation & Zero Social Rewards

- All React Query keys (`['friends', userKey, ...]`, `['social', userKey, ...]`, `['notifications', userKey, ...]`, `['settings', userKey, ...]`) are account-scoped; logout calls `queryClient.clear()`.
- Verified `User A -> Logout -> User B` in the same browser with zero private post/friend/notification leakage.
- Verified `0 XP` and `0 Coin` granted for posts, reactions, comments, friendships, or pokes (Reward Policy V1 preserved intact).
