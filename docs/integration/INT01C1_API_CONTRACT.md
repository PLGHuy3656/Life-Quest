# INT-01C.1 — Photo Proof Integrity API Contract

## 1. Upload Proof (`PUT /api/v1/media/executions/:executionId/proof`)
- **Auth:** Bearer token (must own `executionId`).
- **Body:** Raw image bytes (`image/jpeg`, `image/png`, `image/webp`, `<= 8 MB`).
- **Success (`200 OK`):**
  ```json
  {
    "success": true,
    "data": {
      "id": "<proofId>",
      "mediaId": "<mediaId>",
      "url": "/api/v1/media/<mediaId>",
      "integrity": {
        "status": "VALID_PROOF | SIMILAR_PROOF",
        "code": "PROOF_VALID | PROOF_SIMILAR_IMAGE",
        "requiresAcknowledgement": false,
        "similarityDistance": 4,
        "similarityThreshold": 10,
        "algorithm": "PHASH_DCT_64_V1",
        "matchedReference": {
          "executionId": "<priorExecutionId>",
          "taskTitle": "<userOwnTaskTitle>",
          "completedAt": "2026-12-01T08:00:00.000Z"
        }
      }
    }
  }
  ```
- **Exact Duplicate Rejection (`409 Conflict`):**
  ```json
  {
    "success": false,
    "error": {
      "code": "PROOF_DUPLICATE_EXACT",
      "message": "This proof photo has already been used to complete another task or habit occurrence",
      "details": {
        "integrityStatus": "EXACT_DUPLICATE",
        "matchedReference": {
          "executionId": "<priorExecutionId>",
          "taskTitle": "<userOwnTaskTitle>",
          "completedAt": "2026-12-01T08:00:00.000Z"
        }
      }
    }
  }
  ```
- **Other Error Codes:** `401` unauthenticated, `404 MEDIA_NOT_FOUND` (missing/other-user execution), `409 PROOF_EXECUTION_INACTIVE`, `415 MEDIA_TYPE_UNSUPPORTED`, `422 MEDIA_INVALID_IMAGE`, `503 MEDIA_BUSY` / `MEDIA_SAVE_FAILED`.

## 2. Complete Execution (`POST /api/v1/executions/:executionId/complete`)
- **Request Body (Optional):** `{ "acknowledgeSimilarProof": true }`
- **Success (`200 OK`):** Returns `{ execution, rewardsEarned: { xp, coin }, proofIntegrity }`.
- **Errors:**
  - `400 PROOF_REQUIRED`: No valid stored photo attached.
  - `409 PROOF_DUPLICATE_EXACT`: Authoritative completion-boundary exact duplicate (cannot be bypassed by `acknowledgeSimilarProof`).
  - `409 PROOF_SIMILAR_IMAGE`: Similar proof detected and `acknowledgeSimilarProof !== true`.
  - `409 EXECUTION_ALREADY_COMPLETED` / `QUEST_ALREADY_COMPLETED` / `EXECUTION_OCCURRENCE_ALREADY_COMPLETED`.

## 3. List Execution Proofs (`GET /api/v1/executions/:executionId/proofs`)
- Backward-compatible array of `ExecutionPhotoRef`. When `execution.status === 'IN_PROGRESS'`, the active valid proof also includes `integrity` so page reloads preserve any pending `SIMILAR_PROOF` warning state.

## 4. Security Guarantees
- Never exposes internal filesystem paths, raw `SHA-256` / `pHash` values, or another user's proof history.
