# INT-01C.V.1 — Frontend Defect Resolution Report (`V-01`–`V-06`)

**Date:** 2026-12-01  
**Workspace:** `D:\Development\LifeQuest_Integration` (`integration/full-stack-sync @ 6c80b53`, uncommitted INT-01C + INT-01C.V.1 changes)  
**Deployed Primary Web Bundle (`http://127.0.0.1:45531`):** `assets/index-C4A30nfV.js` & `assets/index-Bx7diZSi.css` (bind-mounted `front-end/dist` → `/usr/share/nginx/html`)  
**Backend Runtime (`http://127.0.0.1:45532`):** `lifequest-primary-backend:int01c` (`status: ok`, `database: connected`, PostgreSQL 18 — untouched)  
**Checkpoint Result:** **`PASS — READY FOR MANUAL UAT GATE`**

---

## 1. Resolution Matrix (`V-01`–`V-06` Resolved; `V-07` & Duplicate Proof Deferred)

| ID | Status | Files Changed | Summary of Resolution |
| --- | --- | --- | --- |
| **V-01** | **RESOLVED & LIVE_VERIFIED** | [ProfileEditDrawer.tsx](file:///D:/Development/LifeQuest_Integration/front-end/src/features/profile/ProfileEditDrawer.tsx), [ProfileBoundaryPage.tsx](file:///D:/Development/LifeQuest_Integration/front-end/src/features/profile/ProfileBoundaryPage.tsx) | Passed `liveAvatarPointer` into `ProfileEditDrawer`, rendering `<PrivateAvatar>` for persisted live avatars; added `"Gỡ ảnh cá nhân"` + inline confirmation bar (`role="alertdialog"`, `profile-avatar-confirm-remove-btn`) respecting Save/Cancel contract; updated live format guidance to `JPEG, PNG, WebP (tối đa 8 MB · tự động cắt tròn)`; invalidated `userMe`, `social`, and `friends` queries on avatar mutation. |
| **V-02** | **RESOLVED & LIVE_VERIFIED** | [TaskDetailPage.tsx](file:///D:/Development/LifeQuest_Integration/front-end/src/features/work/TaskDetailPage.tsx) | Hidden duplicate `task-evidence-boundary` card when `isLiveTask && isTaskCompleted` so `completed-proof-card` is the single persisted proof display directly below completion status; graceful fallback message when historical proof is absent; styled pre-completion saved proof thumbnail with `.completedProofImage`. |
| **V-03** | **RESOLVED & LIVE_VERIFIED** | [TaskDetailPage.tsx](file:///D:/Development/LifeQuest_Integration/front-end/src/features/work/TaskDetailPage.tsx) | Removed stale `"Done · Xem trước cục bộ"` copy from live tasks (`"Lưu ảnh minh chứng bên dưới, sau đó chọn Hoàn thành."`); verified 0 stale preview strings on live completion flows. |
| **V-04** | **RESOLVED & LIVE_VERIFIED** | [ProofPhotoForm.tsx](file:///D:/Development/LifeQuest_Integration/front-end/src/features/work/ProofPhotoForm.tsx), [WorkPage.module.css](file:///D:/Development/LifeQuest_Integration/front-end/src/features/work/WorkPage.module.css) | Replaced harsh bordered button with Warm Companion rounded pill buttons (`.proofPhotoAction`, `.proofPhotoActionDanger`), Lucide icons (`Camera`, `RefreshCw`, `Trash2`, `Upload`), hover/focus-visible/disabled states, and unified preview container reused across Task, Quest child Task, and Habit. |
| **V-05** | **RESOLVED & LIVE_VERIFIED** | [QuestDetailPage.tsx](file:///D:/Development/LifeQuest_Integration/front-end/src/features/work/QuestDetailPage.tsx) | Unified filter chip & `aria-label` to `Chưa gắn chặng` / `Lọc theo chặng`; verified 0 visible `"Epic"` strings in live Quest UI while preserving internal API/model names. |
| **V-06** | **RESOLVED & LIVE_VERIFIED** | [LiveSocialFeedPanel.tsx](file:///D:/Development/LifeQuest_Integration/front-end/src/features/dashboard/LiveSocialFeedPanel.tsx) | Removed all user-facing `"INT-02F"` internal checkpoint codes from Social composer & Save feedback; preserved honest unavailable notices. Native `<input type="datetime-local">` limitation (browser-controlled `mm/dd/yyyy` locale placeholder) documented without fragile custom replacement. |
| **V-07** | **DEFERRED → INT-01D** | — | Per-habit `currentStreak` / `longestStreak` remain `— ngày` honestly until Backend returns per-habit streak metrics. |
| **INT-01C.1** | **DEFERRED → Codex** | — | Authoritative duplicate-photo proof detection (SHA-256 + perceptual hash) assigned to Backend (`INT-01C.1`); no frontend-only security workaround introduced. |
