# LifeQuest — Current Cumulative System Status (MERGE-03 Published)

- **Sole Implementation Agent:** Antigravity (Codex suspended; Codex work preserved in Git ancestry).
- **Publication Status:** **MERGE-03 Published to `develop`** — *"Owner manually retested the corrected implementation and accepted MERGE-03-UAT-R1."* (`origin/main` unchanged).
- **Primary Runtime (`D:\Development\LifeQuest_Integration`):** `LIVE_VERIFIED` (`http://127.0.0.1:45531` · `lifequest-primary-backend:merge03-uat-r1` · `lifequest_uat01` @ **18 canonical migrations, 0 drift** · all owner UAT records and Media SHA-256 preserved).
- **Preserved Peer Branches:** `integration/social-media` (`4f9f4518`), `integration/messenger-realtime` (`17e98429`), `integration/notification-infra` (`3369b41f`, NiFi PoC verified `13/13` and stopped on Primary + 9 QA volumes preserved).
- **Pending Contributor Tracks:** TV2 (`LGH206`) Mobile integration pending; remaining TV4 (`Foxber3656` / Phạm Lê Gia Huy) mascot branch history pending.

## Feature Classification Matrix
| Module / Capability | Status | Notes |
| --- | --- | --- |
| Auth, Session Restore, Multi-Account Isolation & `sid` Socket Sessions | `LIVE_VERIFIED` | PostgreSQL-backed sessions + revocation (`<= 4.5s` passive, immediate on packet). |
| Profile, Settings, Private Avatar, Saved Posts Tab & 2-Column Friend Profile | `LIVE_VERIFIED` | Warm Companion 2-column Friend Profile (`/profile/:uuid`) with strict SRS allowlist + prominent `"Nhắn tin"`; owner-only `"Đã lưu"` tab. |
| Standalone Task, Quest (Goal), Chặng (Milestone) CRUD | `LIVE_VERIFIED` | Preserved from MERGE-02; unsupported live `TaskShareCollabSheet` hidden pending `INT-01I`. |
| Mandatory Photo Proof, Duplicate Protection (`SHA-256`) & Perceptual Similarity | `LIVE_VERIFIED` | Preserved; `proofs/` isolated from Messenger attachments. |
| Habit 4-Week Calendar, Per-Habit Streak, Journey Calendar & Heart System | `LIVE_VERIFIED` | Preserved (`3/3`, `Asia/Ho_Chi_Minh`). |
| Friends, Friend Requests, Block/Unblock (Transactional Pair-Lock) | `LIVE_VERIFIED` | `friendship:<min>:<max>` lock on block, unfriend, DM & group invite. |
| Private Social Feed (Text, Images, Like, Comment, Save, 4-Destination Share Modal, `/posts/:postId`) | `LIVE_VERIFIED` | `INT-01F` + UAT-R1 live; `POST_SHARE` dynamically viewer-authorized with image thumbnails. |
| Direct Messenger, Group Chat, Group Modal, Friend Search, Details Panel, Recall, Server Search, Floating Chat & Realtime | `LIVE_VERIFIED` | `INT-01J` + `INT-00R.2d` + UAT-R1 live (`MESSENGER_ENABLED=true`, `REALTIME_ENABLED=true`, `VITE_MESSENGER_LIVE=true`; Migration #18). |
| Apache NiFi 2.13.0 PoC | `POC_VERIFIED` | `INT-00R.3` (`3369b41f`) verified on isolated QA (`13/13`); inactive/stopped on Primary. |
| **Next Checkpoint (`INT-01I`):** Social Collaboration, Activity Sharing, Duo, Group Challenge, Group Quest & Social Streak | `DEFERRED` | Old local Social Streak simulation (`"Không tìm thấy Chuỗi đồng hành cho hội thoại này."`) hidden on live tasks; full domain deferred to `INT-01I`. |
| Notification V2/Outbox, Albums/Moments, Shop/Wardrobe, Heart Recovery, AI Studio, TV2 Mobile | `DEFERRED` | Explicitly excluded from MERGE-03. |

## Next Checkpoint Backlog — `INT-01I` (Proposed & Deferred — NOT Implemented in MERGE-03)
**Owner-Approved Core Direction for Social Streak:**
- Two friends can automatically establish a Social Streak by sharing completed personal activities on **3 consecutive days**.
- **Do NOT** require an existing Social Streak, Duo Challenge, or shared Quest before the first contribution.

**Proposed Detailed Policy (To Be Finalized & Accepted in `INT-01I`):**
- Both users contribute on each qualifying day.
- Qualifying activity: completed personal **Task** or **Habit** (server-authoritative completion verification).
- **3 consecutive qualifying days** activate the Social Streak.
- At most **1 qualifying contribution** per participant, conversation, and business day.
- **`Asia/Ho_Chi_Minh`** business-day boundaries.
- Tracks **current streak** and **longest streak**.
- **No Coin wagering**; **no Heart deduction** for losing a Social Streak.
- Group threshold, membership snapshot, recall, and contribution-revocation semantics to be finalized in `INT-01I`.
