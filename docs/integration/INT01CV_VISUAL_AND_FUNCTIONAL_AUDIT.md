# INT-01C.V — Frontend Visual Audit, Manual Functional QA & Contributor UI Reconciliation Review

**Date:** 2026-12-01  
**Primary Workspace:** `D:\Development\LifeQuest_Integration` (`integration/full-stack-sync @ 6c80b53`, uncommitted INT-01C working tree preserved untouched)  
**Protected Directories:** `LifeQuest_Repo`, `LifeQuest_Backups`, `LifeQuest_Assets` — untouched  
**Verified Live Runtime (`lifequest-primary`):**
- Web: `http://127.0.0.1:45531` (`lifequest-primary-frontend-1`, `nginx:alpine`, serving `assets/index-DCK4wiEM.js` & `assets/index-DXKBuD3D.css`, built `14:10:13` — confirmed AFTER `TaskDetailPage.tsx` `14:08:41` update)
- Backend: `http://127.0.0.1:45532/api/v1/health` (`lifequest-primary-backend:int01c` → `status: ok`, `database: connected`, PostgreSQL 18)
- Test Methodology: Real headless Chromium browser sessions against `127.0.0.1:45531` using disposable UAT accounts (`uat_a_*`, `uat_b_*`, `uat_c_*`, `uat_q_*`), separate browser contexts for multi-account checks, zero mock interception, zero modification to Backend/DB/Docker/Fox assets.

---

## 1. Surface Classification Matrix

| Area / Surface | Classification | Observed Live Behavior | Screenshot Evidence |
| --- | --- | --- | --- |
| **Profile & Avatar (Upload, Crop, Header, Profile, Feed, Friends, Reload, Relogin, Privacy)** | **`LIVE`** *(with 2 defects below)* | Upload persists in PostgreSQL & private media volume; circular crop renders cleanly without distortion in Profile, Header, Social Composer, Feed author, and Account B Friends Card; survives reload & logout/login; private avatar URL returns `401` unauthenticated & `404` for unrelated Account C. | [01-profile-avatar.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int01cv/01-profile-avatar.png), [03-social-feed-avatar.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int01cv/03-social-feed-avatar.png), [04-friends-card-avatar.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int01cv/04-friends-card-avatar.png) |
| **Profile Edit Modal — Live Avatar Preview & Remove** | **`FUNCTIONAL_DEFECT`** | Opening "Chỉnh sửa trang cá nhân" shows fallback initials (`UA`) instead of the user's live uploaded avatar and provides no remove/clear button for a live avatar; copy says `JPG, PNG, WebP, GIF (tối đa 5 MB)` while `mediaApi` enforces `JPEG, PNG, WebP` up to `8 MB`. | [05-avatar-removed.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int01cv/05-avatar-removed.png) |
| **Task Detail & Mandatory Photo Proof** | **`LIVE`** *(with 3 visual defects below)* | `Hoàn thành` button is proactively disabled without proof (`POST /executions/:id/complete` returns `400`); Vietnamese controls (`Chọn ảnh`, `Đổi ảnh`, `Gỡ ảnh`, `Lưu ảnh minh chứng`) work; upload + completion succeeds (+10 XP, +5 Xu); `completed-proof-card` renders the stored proof image directly below completion status and persists across full reload. | [06-task-proof-rejected.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int01cv/06-task-proof-rejected.png), [08-task-completed-proof.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int01cv/08-task-completed-proof.png), [09-task-completed-reload.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int01cv/09-task-completed-reload.png) |
| **Quest & Epic (`Chặng`) Progress** | **`LIVE`** *(with 1 minor visual defect)* | Completing child Task with mandatory proof updates Quest progress to `100%` (`1/1 nhiệm vụ hoàn thành`), updates PlayerStatsRail (`1` streak / `5` Xu), and persists after reload. | [11-quest-epic-after-reload.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int01cv/11-quest-epic-after-reload.png) |
| **Habit Detail Modal (`HabitDetailModal`)** | **`PARTIALLY_LIVE`** *(with 1 visual defect)* | Preserves approved layout: `Habit` badge, Category badge (`Cá nhân`), Recurrence (`Mỗi ngày`), 3 pastel stat cards, 4-week calendar grid (`T2..CN` + `dd/mm`, orange border on today), Send/Pin/Close actions, and `ProofPhotoForm`. Per-habit `Chuỗi hiện tại` & `Kỷ lục` remain `— ngày` (not yet returned by Backend). | [12-habit-detail-live.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int01cv/12-habit-detail-live.png), [13-habit-detail-preview.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int01cv/13-habit-detail-preview.png) |
| **Profile "Thành tích Streak & Quest" / Badges / Album / Floating Messenger** | **`MOCK_ONLY`** | Non-blocking preview surfaces still render static sample items (`Chạy 10km đầu tiên`, `Đạt IELTS 6.5`, `Huy hiệu 6/12`, floating chat bubbles) on newly created live accounts. | [01-profile-avatar.png](file:///D:/Development/LifeQuest_Integration/docs/integration/screenshots/int01cv/01-profile-avatar.png) |

---

## 2. Verified Visual & Functional Defects (Actionable Backlog — Updated in INT-01C.V.1)

| ID | Type | Severity | Status (INT-01C.V.1) | Location | Defect Description |
| --- | --- | --- | --- | --- | --- |
| **V-01** | `FUNCTIONAL_DEFECT` | **P1** | **RESOLVED** | `ProfileEditDrawer.tsx` / `ProfileBoundaryPage.tsx` | Live uploaded avatar preview, inline destructive removal confirmation, and `JPEG, PNG, WebP / 8 MB` copy fixed & verified. |
| **V-02** | `VISUAL_DEFECT` | **P1** | **RESOLVED** | `TaskDetailPage.tsx` | Duplicated proof card below completed Task hidden; single persisted `completed-proof-card` verified after F5. |
| **V-03** | `VISUAL_DEFECT` | **P1** | **RESOLVED** | `TaskDetailPage.tsx` | Stale `"Done · Xem trước cục bộ"` removed from live Task workflow. |
| **V-04** | `VISUAL_DEFECT` | **P2** | **RESOLVED** | `ProofPhotoForm.tsx` / `WorkPage.module.css` | Warm Companion rounded pill buttons + Lucide icons applied across Task, Quest child Task, and Habit. |
| **V-05** | `VISUAL_DEFECT` | **P2** | **RESOLVED** | `QuestDetailPage.tsx` | Unified remaining `"Epic"` filter label/aria-label to `Chưa gắn chặng` / `Lọc theo chặng`. |
| **V-06** | `VISUAL_DEFECT` | **P2** | **RESOLVED** | `LiveSocialFeedPanel.tsx` & `TaskDetailPage.tsx` | Removed internal `"INT-02F"` labels; documented native `datetime-local` browser locale limitation. |
| **V-07** | `NOT_IMPLEMENTED` (Backend Gap) | **P2** | **DEFERRED → INT-01D** | `HabitDetailModal.tsx` / Backend `schedules` | Live Habit Detail displays `— ngày` for `Chuỗi hiện tại` and `Kỷ lục` until Backend returns per-habit streak metrics (recorded for Codex / TV1). |

---

## 3. Workspace Safety Confirmation

- Zero files modified in `backend/`, `prisma/`, `docker-compose.yml`, `front-end/src/`, or protected directories (`LifeQuest_Repo`, `LifeQuest_Backups`, `LifeQuest_Assets`).
- Zero Git write operations (`commit`, `push`, `merge`, `reset`, `clean`).
- All owner accounts, records, and Docker volumes preserved untouched.
