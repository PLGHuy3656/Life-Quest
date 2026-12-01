# INT-01C.1 — Frontend Proof Duplicate & Similarity Warning UI

## 1. Scope & Design Preservation
Preserves the approved INT-01C.V.1 LifeQuest Warm Companion UI without redesigning Task Detail, Habit Detail, Profile, or Calendar. All new feedback cards reuse existing design tokens in `front-end/src/features/work/WorkPage.module.css`.

## 2. Modified Frontend Files
- `front-end/src/types/api.ts` & `front-end/src/services/api/httpClient.ts`: Preserve optional `error.details` on `ApiClientError`.
- `front-end/src/services/api/mediaApi.ts`: Add `ProofIntegrityOutcome`, `ProofIntegrityReference`, and `formatMatchedReferenceText`.
- `front-end/src/services/api/executionsApi.ts` & `front-end/src/hooks/useWorkData.ts`: Support optional `{ acknowledgeSimilarProof?: boolean }` in `completeExecution`.
- `front-end/src/features/work/ProofPhotoForm.tsx`: Shared proof upload form for Standalone Task, Quest child Task, and Habit check-in:
  - **Exact Duplicate (`PROOF_DUPLICATE_EXACT`, `data-testid="proof-duplicate-exact-error"`):**
    - Title: `Ảnh minh chứng đã được sử dụng`
    - Description: `Ảnh này đã được dùng để hoàn thành một nhiệm vụ hoặc lượt check-in trước đó. Vui lòng chọn ảnh mới.`
    - Optional safe reference line (`Ảnh từng dùng cho: "<taskTitle>" · <date>`).
    - Action: `Chọn ảnh khác`; submit remains disabled until a new valid image is chosen.
  - **Similar Photo (`PROOF_SIMILAR_IMAGE`, `data-testid="proof-similar-warning"`):**
    - Title: `Ảnh minh chứng có vẻ tương đồng`
    - Description: `Ảnh này khá giống một ảnh bạn đã nộp trước đó. Hãy kiểm tra lại hoặc chọn ảnh mới.`
    - Actions: `Chọn ảnh khác` and `Tiếp tục nếu đây là ảnh mới`.
- `front-end/src/features/work/TaskDetailPage.tsx`: Displays the amber similarity warning card below the saved proof preview, keeps `Hoàn thành` disabled until user clicks `Tiếp tục nếu đây là ảnh mới` or replaces the photo (`Chọn ảnh khác`), and sends `acknowledgeSimilarProof` on completion.
- `front-end/src/features/work/HabitsPage.tsx` & `HabitDetailModal.tsx`: Wires `acknowledgeSimilarProof` into `handleCompleteToday` so Habit check-ins reject exact duplicates cleanly and prompt on similar images without granting XP/Coin prematurely.

## 3. Automated Component & Browser Evidence
- Vitest: `front-end/src/features/work/ProofPhotoForm.test.tsx` (2/2 PASS).
- Playwright Live screenshots: `docs/integration/screenshots/int01c1/01-exact-duplicate-task-error.png`, `02-similar-photo-warning.png`, `03-habit-exact-duplicate-error.png`.
