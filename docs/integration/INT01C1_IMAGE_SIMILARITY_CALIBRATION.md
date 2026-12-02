# INT-01C.1 — Perceptual Image Similarity Calibration (`PHASH_DCT_64_V1`)

## 1. Algorithm Specification
- **Algorithm Name / Version:** `PHASH_DCT_64_V1` (64-bit 2D DCT-II Perceptual Hash)
- **Implementation:** `backend/src/modules/media/proofIntegrityService.js` using existing `sharp@0.35.6` (zero new npm dependencies, compatible with Node.js v24.21/v24.23 on Windows & Linux Docker).
- **Deterministic Normalization:**
  1. `sharp(bytes, { limitInputPixels: 20_000_000 })`
  2. `.rotate()` (EXIF auto-orientation)
  3. `.flatten({ background: '#f5f3ee' })` (alpha normalization)
  4. `.resize(32, 32, { fit: 'fill', kernel: 'lanczos3' })`
  5. `.greyscale().raw()` (1024-byte luminance buffer)
  6. Flat-image guard: if luminance standard deviation `< 1.5`, returns `null` (prevents false positives on solid-color synthetic images; exact SHA-256 still applies).
  7. Separable 2D DCT-II -> top-left `8×8` low-frequency coefficients -> 63 AC median threshold -> 64-bit unsigned integer encoded as 16 lowercase hex chars.
- **Similarity Metric:** 64-bit Hamming distance (`0..64`).
- **Configured Threshold:** `DEFAULT_SIMILARITY_THRESHOLD = 10` (env override `PROOF_SIMILARITY_MAX_DISTANCE`, integer `0..32`).
- **Bounded Query:** Scans at most `500` most recent `ProofConsumption` rows per user (`ORDER BY consumedAt DESC LIMIT 500`).

## 2. Empirical Calibration Matrix
Executed via `calibrate_phash.mjs` against `PHASH_DCT_64_V1` (base hash `5adeed70702a322c`, threshold `<= 10`):

| Test Transformation | Computed pHash | Hamming Distance | Decision (`<= 10`) |
| --- | --- | --- | --- |
| Identical bytes | `5adeed70702a322c` | **0** | `SIMILAR_PROOF` *(blocked earlier by SHA-256)* |
| JPEG Q80 recompressed | `5bdeed60702a322c` | **2** | `SIMILAR_PROOF` |
| JPEG Q50 recompressed | `5adeed70702a322c` | **0** | `SIMILAR_PROOF` |
| Resized 50% (160×120) | `5adeed70702a322c` | **0** | `SIMILAR_PROOF` |
| Resized 150% (480×360) | `5adeed70702a322c` | **0** | `SIMILAR_PROOF` |
| Mild brightness (+12%) & saturation (+15%) | `5bdeed607029322c` | **4** | `SIMILAR_PROOF` |
| Minor crop (5%) | `5ad7ed70706a3029` | **6** | `SIMILAR_PROOF` |
| Moderate crop (12%) | `5ad5ef70754a3048` | **12** | `VALID_PROOF` |
| Same location, different foreground object | `40dbef7468261a99` | **18** | `VALID_PROOF` |
| Different scene B | `3a9b486797351c34` | **30** | `VALID_PROOF` |
| Different scene C | `6c99301d1df29572` | **38** | `VALID_PROOF` |
| Different scene D | `6fb4301f19d819cc` | **36** | `VALID_PROOF` |

## 3. Known Limitations
- Crops `> 10%`, heavy rotations (90°/180°), horizontal flips, heavy overlays/stickers, or screenshots with large UI borders can exceed Hamming distance `10` and return `VALID_PROOF`.
- Solid-color / near-zero-variance images (`stdDev < 1.5`) skip pHash (`null`) and rely solely on exact `SHA-256`.
- Similarity is **advisory only** and does not prove dishonesty or verify real-world activity.
