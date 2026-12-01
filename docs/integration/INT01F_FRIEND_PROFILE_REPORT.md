# INT-01F — Live Friend Profile Report

- **Backend Endpoint:** `GET /api/v1/friends/:friendId/profile` (`friendsRoute.js`, `friendsController.js`, `friendsService.js`, `friendsRepository.js`)
- **Frontend Component:** `front-end/src/features/profile/LiveFriendProfileView.tsx` mounted seamlessly inside `ProfileBoundaryPage.tsx` for authenticated `/profile/:uuid` routes (while keeping guest/mock slug profiles untouched for FE-13C mocked tests).

## Strict SRS Allowlist Enforcement
- **Exposed (subject to privacyMode & friendship):** `id`, `username`, `joinedAt`, `relationshipStatus`, `friendshipId`, `profile.displayName`, `profile.title`, `profile.bio` (when authorized), `profile.avatarUrl` (loaded via `PrivateAvatar`), `stats.level`, `stats.friendCount`, `stats.postCount`, and authorized Social `posts` (`PUBLIC` + `FRIENDS` for accepted friends; `PUBLIC` only for non-friends; empty when `privacyMode = PRIVATE`).
- **Never Exposed:** `email`, `passwordHash`, `settings` secrets, private Tasks, Habits, Proof images (unless explicitly shared in a Social post), Calendar entries, or Heart/Coin internals.
- **Blocked Access:** Bidirectional `BLOCKED` relationship immediately returns `403 BLOCKED_RELATIONSHIP`.
- **Deferred Sections Explicitly Labeled:** Albums (`INT-01G`) and Achievements are clearly marked as upcoming rather than mocked as live data.
