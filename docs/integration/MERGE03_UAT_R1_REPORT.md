# LIFEQUEST — MERGE-03-UAT-R1 ACCEPTANCE & CUTOVER REPORT

- **Checkpoint:** `MERGE-03-UAT-R1` (Owner UAT Corrections — Profile, Private Social & Messenger)
- **Branch:** `integration/merge03-social-messenger`
- **Previous MERGE-03 Candidate:** `177d6330762128aa1c1098738cae8a0157d1d775`
- **Authoritative Primary:** `D:\Development\LifeQuest_Integration` (`http://127.0.0.1:45531`)
- **Primary Backend Image:** `lifequest-primary-backend:merge03-uat-r1` (rollback `lifequest-primary-backend:merge03` preserved)
- **Verdict:** **`MERGE-03 PUBLISHED — OWNER UAT ACCEPTED`**
- **Owner Manual UAT Record:** *"Owner manually retested the corrected implementation and accepted MERGE-03-UAT-R1."*
  - **Automated Acceptance:** Verified on final publication candidate (Backend Lint/Build/Policy/Socket/Integration/Realtime, Frontend Typecheck/Lint/Build/Fox Gate I/Vitest/Playwright Mocked/Full Clean Playwright Live with `0 retries`).
  - **Visual QA:** 11 real browser screenshots captured and visually inspected; post-UAT-R1 owner polish applied (Messenger filter tab `"Bạn bè"`, 1:1 2-column Warm Companion Friend Profile, shared post image thumbnails, deferred Social Streak modal hidden on live tasks).
  - **Owner Overall Acceptance:** Owner manually retested the corrected Primary runtime (`http://127.0.0.1:45531`) and explicitly accepted `MERGE-03-UAT-R1` for publication to `develop`.
  - **Deferred Functionality (NOT implemented in MERGE-03):** Social Streak, completed Task/Habit/Quest activity sharing, Companion/Duo invitations, Group Challenge, Group Quest (deferred to **`INT-01I`**); Production NiFi activation, Notification V2 / Transactional Outbox, Albums/Moments, Shop/Heart Recovery, AI Studio, TV2 Mobile.

---

## 1. UAT-01..UAT-10 & Composer Polish Summary

| Item | Requirement | Implementation & Verification |
|---|---|---|
| **UAT-01** | Full Friend Profile (Warm Companion) | Upgraded `LiveFriendProfileView.tsx` to Warm Companion layout (`ClothCover`, avatar, displayName/username, bio, relationship badge, public stats, real author posts via `GET /api/v1/feed?authorId=<id>`, deferred Album/Moments tab). Zero private XP/Coin/Heart/email/Task/Habit/Calendar/proof/saved-post leakage. |
| **UAT-02** | Discoverable "Đã lưu" Tab in Own Profile | Added owner-only `"Đã lưu"` tab (`profile-tab-saved`) in `ProfileBoundaryPage.tsx` rendering `OwnerSavedPostsPanel.tsx` (never rendered on friend profiles). Instant unsave sync, reload persistence, original post link `/posts/:postId`. |
| **UAT-03** | Share Modal (4 Destinations) & `POST_SHARE` | Built `SharePostModal.tsx` (1. Repost to feed, 2. Send to friend DM, 3. Send to group chat, 4. Copy working `/posts/:postId` link) + `PostDetailPage.tsx`. Backend `POST_SHARE` dynamically authorizes viewers on read (`sharedPostUnavailable: true` + `sharedPost: null` on private/deleted/blocked posts — zero caption snapshotting). |
| **UAT-04** | Prominent "Nhắn tin" on Friend Profile | Prominent Vietnamese `"Nhắn tin"` button (`friend-profile-message-btn`) on accepted Friend Profiles opening canonical `directKey` conversation; hidden/disabled for non-friends. |
| **UAT-05** | LifeQuest Group Creation Modal | Built `GroupCreateModal.tsx` replacing native inline HTML controls: group name + validation, searchable accepted friends with avatars, selectable checkboxes, selected-member chips & count, explicit invitation semantics, Cancel/Submit. |
| **UAT-06** | Messenger Friend Search | Upgraded `ConversationSidebar.tsx` to search BOTH **Hội thoại** and **Bạn bè** (accepted friends by displayName & `@username`, even with no existing DM) with distinct empty states and one-click canonical direct conversation open. |
| **UAT-07** | LifeQuest Conversation Details Panel | Built `LiveConversationDetailsPanel.tsx` replacing raw inline `<aside>` for Direct (avatar, "Xem hồ sơ", live Search, Shared images, Shared posts) and Group (identity, inline rename, member roles, role-gated promote/transfer/remove, Invite + pending cancellations, live Search, Shared media, Dissolve/Leave). Zero mock mute/streak/duel controls. |
| **UAT-08** | Hide Mock Quest / Preview Controls | Hidden unsupported Quest header button and `PREVIEW` pill in live Messenger & Floating Chat; preserved mocked preview fixtures cleanly for non-live mode. |
| **UAT-09** | Real Message Recall | Additive Migration #18 (`recalledAt`, `recalledById`, `POST_SHARE`, `sharedPostId`). `POST /api/v1/conversations/:id/messages/:messageId/recall` (sender-only, `TEXT`/`IMAGE`/`POST_SHARE`), tombstone `"Tin nhắn đã được thu hồi"`, excluded from history/previews/search, revokes attachment access (`mediaService.getPhoto` -> `404`), realtime sync across `MessagesPage`, `ConversationSidebar`, and `FloatingChatWindow`. |
| **UAT-10** | Server-Backed Message Search | `GET /api/v1/conversations/:id/messages/search` (parameterized case-insensitive, paginated, excludes recalled, enforces `joinedAt` boundary). Highlighted keyword results + sender + timestamp + click-to-jump in `LiveConversationDetailsPanel.tsx` & `ChatTimeline.tsx`. |
| **Composer** | Composer & Floating Chat Polish | Crisp placeholder, `min-height: 40px`, `overflow-y: hidden` until `scrollHeight > 112`, zero clipped placeholders/unnecessary scrollbars, `POST_SHARE` card `maxWidth: 270` with zero overlap in `FloatingChatWindow`. |

---

## 2. Database Migration #18 & Schema Drift Verification

- **Migration:** `backend/prisma/migrations/20261201223000_merge03_uat_r1_messenger_recall_share_search/migration.sql` (strictly additive; all 17 MERGE-03 migrations preserved byte-identically).
- **Fresh DB (`0 -> 18` on `lq_uatr1_fresh`):** PASS, `prisma migrate diff --exit-code` = `0` (**0 drift**).
- **Populated DB (`17 -> 18` on read-only clone of live `lifequest_uat01`):** PASS, `prisma migrate diff --exit-code` = `0` (**0 drift**).
- **Live Primary DB (`17 -> 18` on `lifequest_uat01`):** PASS, `18 migrations found`, `Database schema is up to date!`, `PRIMARY_DRIFT_EXIT=0` (**0 drift**).

---

## 3. Automated QA & Security Matrix

| Suite | Result | Notes |
|---|---|---|
| Backend Lint (`eslint --max-warnings 0`) | **PASS** | 0 errors, 0 warnings |
| Backend Build (`prisma generate` 7.10.1 + Babel) | **PASS** | 153 files compiled |
| Backend Policy & Socket Security | **PASS** | `messengerPolicy` + `socketSecurity` |
| Backend Realtime + UAT-R1 Security (`int01jAcceptance.test.mjs`) | **7/7 PASS** | Includes Test 7: Recall ACL (`403`), concurrent recall vs attachment fetch (`404`), Search excluding recalled & enforcing `joinedAt`, `POST_SHARE` dynamic auth (`sharedPostUnavailable` after PRIVATE), Author feed filter. Passive revocation delay: `4029ms`. |
| Full Backend Integration Suite (12 files) | **33/33 PASS** | 0 fail, 0 skip |
| Frontend Typecheck (`tsc -b --noEmit`) | **PASS** | 0 errors |
| Frontend Lint (`eslint --max-warnings 0`) | **PASS** | 0 errors, 0 warnings |
| Fox Gate I Asset Integrity | **32/32 PASS** | SHA-256 verified |
| Frontend Vitest Unit Suite | **172/172 PASS** | Updated `MessagesPage.live.test.tsx` for UAT-05/06 |
| Playwright Mocked E2E | **47/47 PASS** | `retries: 0` |
| Playwright Live E2E | **26/26 PASS** | `retries: 0` (incl. updated Share Modal, Friend Profile, Group Modal/Details) |

---

## 4. Visual Acceptance (Section 17 — 11 Real Browser Screenshots)

All 11 real Chromium screenshots captured against live Backend + PostgreSQL and visually inspected in `docs/integration/screenshots/merge03_uat_r1/`:

1. `01_friend_profile.png` — Friend Profile (`UAT-01`, `UAT-04`)
2. `02_saved_posts_profile.png` — Owner Profile `"Đã lưu"` tab (`UAT-02`)
3. `03_share_modal.png` — Share Modal 4 destinations (`UAT-03`)
4. `04_messenger_search.png` — Messenger search: **Hội thoại** & **Bạn bè** (`UAT-06`)
5. `05_group_create_modal.png` — Group creation modal with chips & search (`UAT-05`)
6. `06_direct_conversation_details.png` — Direct Conversation Details (`UAT-07`)
7. `07_group_conversation_details.png` — Group Conversation Details (`UAT-07`)
8. `08_message_action_menu.png` — Message action menu `"Thu hồi tin nhắn"` (`UAT-09`)
9. `09_recalled_message.png` — Recalled message tombstone + sidebar sync (`UAT-09`)
10. `10_message_search_results.png` — Server-backed message search with highlight (`UAT-10`)
11. `11_floating_chat.png` — Floating Chat window (zero PREVIEW pill, zero scrollbar, zero card overlap)

---

## 5. Primary Backup, Cutover & Data Preservation (Section 19)

- **Fresh Pre-Cutover Backup:** `D:\Development\LifeQuest_Backups\MERGE03_UAT_R1_PRIMARY_20261201\`
  - `lifequest_uat01.dump` (337,080 bytes), `lifequest_uat01.sql` (389,522 bytes + `.sha256`), `primary_media.tar` (3,325,420 bytes), `dist_before_uatr1/`, `pre_cutover_counts.txt`, `pre_cutover_media_sha256.txt`.
- **Owner UAT Data Preservation (Pre vs Post Cutover):**
  - `User: 34 -> 34`, `Friendship: 10 -> 10`, `SocialPost: 14 -> 14`, `SavedPost: 1 -> 1`, `Conversation: 1 -> 1`, `Message: 3 -> 3`, `Goal: 4 -> 4`, `Quest: 28 -> 28`.
  - **Media SHA-256 Diff:** `0` across all **40** files (`/app/storage/media`).
- **Live Endpoints Verified:**
  - Web `http://127.0.0.1:45531/` -> `200 OK`
  - API `http://127.0.0.1:45532/api/v1/health` -> `200 OK`
  - pgAdmin `http://127.0.0.1:45535/` -> `200 OK`
  - Socket.IO `http://127.0.0.1:45531/socket.io/?EIO=4&transport=polling` -> `200 OK`
  - Apache NiFi (`lifequest-anti-nifi`) remains stopped.

---

## 6. Contributor History Correction (Section 20)

- Corrected `MERGE03_CONTRIBUTOR_ANCESTRY_REPORT.md`: commit `7cdcc43512e417b2e5a262852233359d76f67534` is verified as authored by **`VKhamNguyen <vankham2006@gmail.com>` (TV3, NOT TV2)**.
- TV2 Mobile branches remain explicitly tracked as `PENDING_FUTURE_TRACK`.
- Remaining TV4 feature branches are accounted independently.
- **No remote push, no `develop` or `main` merge performed — stopped for Owner Retest.**
