# INT-01C.1 — Media & Proof Integrity Security Report

## 1. Input & Resource Protection
- **Strict Format & Size Guard:** Only `image/jpeg`, `image/png`, `image/webp` up to `8 MiB` (`MAX_PHOTO_BYTES`). Magic bytes & format verified via `sharp(bytes, { limitInputPixels: 20_000_000, failOn: 'warning' })`; animated multi-page payloads rejected (`(metadata.pages ?? 1) !== 1`).
- **Decode Concurrency Cap:** `activeDecodes <= 2` (`503 MEDIA_BUSY` when saturated) protects memory and CPU against decompression bombs and parallel decode storms.
- **Bounded Similarity Scan:** `MAX_SIMILARITY_CANDIDATES = 500` indexed by `(userId, consumedAt DESC)`. No full-table scans or loading historical image files into memory during upload/completion.
- **Filesystem Safety:** `storageKeyPattern` regex validation, `O_NOFOLLOW` on reads, `0o700` dirs / `0o600` files, `wx` exclusive creation, no static directory mount.

## 2. Privacy & Authorization Isolation
- **Per-User Duplicate Scope:** Exact and perceptual checks query strictly `WHERE userId = <authenticatedUserId>`.
- **Zero Cross-Account Leakage:** Account B uploading the same image as Account A receives `VALID_PROOF` and never learns Account A's hashes, Media IDs, task titles, or completion dates.
- **No Public Hash Search API:** No endpoint exposes raw `SHA-256`, `normalizedSha256`, or `perceptualHash` values or allows searching hashes.
- **Server-Authoritative Enforcement:** Client-provided hashes are never accepted; UI manipulation cannot bypass `PROOF_DUPLICATE_EXACT` because `completeExecution` enforces both advisory locks and DB `UNIQUE` constraints on `ProofConsumption`.
- **Reward Protection:** Rejected duplicate completions never advance Task/Quest/Epic/Habit state, XP, Coin, Level, or Streak.
