# INT-01B — Profile Live Integration Report

**Date:** 2026-11-29  
**Classification:** **`LIVE_VERIFIED`** (Own Profile read/update & session isolation; public `:userId` adapter ready)

---

## 1. Changes Implemented

- [usersApi.ts](file:///D:/Development/LifeQuest_Integration/front-end/src/services/api/usersApi.ts): Added `getUserById(userId)` for `GET /api/v1/users/:userId`.
- [ProfileBoundaryPage.tsx](file:///D:/Development/LifeQuest_Integration/front-end/src/features/profile/ProfileBoundaryPage.tsx):
  - **Removed silent mock fallback for authenticated users:** `useMockSelf` is now `isMockSession || (!isAuthenticated && !liveUser)`. When `isLiveAuthSelf` (`isAuthenticated && !isMockSession`), loading renders `<LoadingSkeleton height={160} />` (`data-testid="profile-loading"`) and errors render `<ErrorBanner />` with retry (`data-testid="profile-error"`), never falling back to `mockProfile` (`"Quang Huy"`).
  - **Real profile updates:** `handleSaveProfile` calls `await usersApi.updateMe({ displayName, title, bio })`, invalidates `['user']`, refetches `userQuery`, and surfaces explicit errors without mutating `mockProfileStore` or closing the drawer on failure.
  - **Accurate edit drawer prefill:** `ProfileEditDrawer` receives `liveInitialEditData` derived from `liveUser` instead of `mockProfile`.
  - **Live stats & friend counts:** Authenticated Profile reads `useGamificationMeQuery()`, `useTodayQuery()`, `useStreaksQuery()`, `useFriendsQuery()`, and `useFriendRequestsQuery('incoming')`.
  - **Friends tab integration:** Renders `<LiveFriendsPanel />` inside `activeTab === 'friends'` when `isOwnRoute && isLiveAuthSelf`.

---

## 2. Demo / Unsupported Boundaries Preserved

- **Avatar binary upload:** Backend has no avatar upload endpoint; Fox poster & preset preview remain local.
- **Album / Moments / Badges (`TRANG TRÍ`):** Preserved as clearly labeled preview boundaries until Media/Achievements live slices.
- **Public `/profile/:userId` route:** `usersApi.getUserById` is ready; `ProfileBoundaryPage` retains slug-based preview projections for mock peers until unified UUID routing.

---

## 3. Live & Automated Verification

- Live Docker API `PATCH /api/v1/users/me` + `GET /api/v1/users/me`: **PASS** (persisted `displayName` & `bio` in PostgreSQL).
- Live Playwright E2E `e2e-live/auth-profile-settings.live.spec.ts`: **PASS** (`36.9s`, reload persistence + multi-account isolation).

## Bổ sung checkpoint 30/11/2026

Xem [API Friends đã nối](INT01B_FRIENDS_CONTRIBUTOR_API_INTEGRATION.md), [kết quả regression mới](INT01B_FULL_REGRESSION_RESULTS.md) và [hàng rào môi trường test](INT01B_TEST_ENVIRONMENT_ISOLATION.md). Báo cáo cũ ở trên giữ làm bằng chứng lịch sử. Các mục còn mở được theo dõi trong [ma trận Backend cập nhật](INT01B_UPDATED_BACKEND_GAP_MATRIX.csv).
