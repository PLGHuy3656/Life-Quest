# INT-01C.V.1 — Browser & Static Regression Report

**Date:** 2026-12-01  
**Deployed Primary Bundle:** `assets/index-C4A30nfV.js` & `assets/index-Bx7diZSi.css` (`http://127.0.0.1:45531`)  
**Disposable QA Account Used:** `uat_v1_*` (owner accounts, records, and Docker volumes untouched)

---

## 1. Automated Static & Unit Gates

| Gate | Result | Details |
| --- | --- | --- |
| `npm run typecheck` | **PASS** | Exit `0` |
| `npm run lint -- --max-warnings 0` | **PASS** | Exit `0` (`0` warnings) |
| `npm run build` | **PASS** | `1982` modules transformed, `32/32` Fox Gate I assets verified against `GATE_I_FINAL_SHA256SUMS.txt` |
| `npx vitest run` | **PASS** | **36/36 test files · 166/166 tests passed** (`75.30s`) |

---

## 2. Live Browser Verification (`lifequest-primary` @ `45531` / `45532`)

| Scenario | Result | Observed Evidence |
| --- | --- | --- |
| **V-01 Profile Edit Modal** | **PASS** | `modalShowsLiveAvatar: true`, `modalHas8MbCopy: true`, `hasRemoveBtn: true`, `confirmBarVisible: true`, `avatarStillIntactAfterCancel: true`, `avatarRemovedAfterReload: true` |
| **V-02 / V-03 / V-04 Task Proof** | **PASS** | `hasStaleMockCopy: false`, `completedProofCards: 1`, `duplicateEvidenceBoundary: 0` (persisted after F5) |
| **V-05 Quest Terminology** | **PASS** | `hasLegacyEpicWord: false`; screenshot confirms `Chưa gắn chặng (1)` |
| **V-06 Social Composer & Dashboard** | **PASS** | `hasInt02fLabel: false`, `foxRailVisible: true`, `quickCreateVisible: true`, `desktopOverflow: false` |
| **Calendar Day View Proof** | **PASS** | `monthCaptured: true`, `weekCaptured: true`, `dayCaptured: true`, `dayViewProofImgs: 1` |
| **Responsive `390×844` Matrix** | **PASS (5/5)** | `dashboard`, `task-detail`, `quest-detail`, `calendar`, `profile` all `scrollWidth === 390 === clientWidth` (`overflow: false`) |

*Script Defect Note (preserved transparently):* First run of `int01cv1_verify_all.mjs` failed at line 169 due to Playwright strict mode matching both `<h3>` and `<label class="sr-only">` for `text=Hôm nay bạn muốn làm gì?` — fixed with `.first()` (script issue, not an app defect).
