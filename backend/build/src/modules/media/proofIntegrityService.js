// Authoritative proof integrity service for INT-01C.1.
// Reuses the per-user SHA-256 anti-duplicate concept from VKhamNguyen's
// ai-pipeline/src/engines/proofVerificationService.ts (ebf137bb65fd8883a53e392f5a04ce0ac323f022),
// upgraded to persistent PostgreSQL consumption tracking, bounded DCT-64 perceptual hashing,
// and transactional completion-boundary enforcement.
import { createHash } from 'node:crypto';
import sharp from 'sharp';
import ApiError from "../../common/errors/ApiError.js";
export const PERCEPTUAL_ALGO = 'PHASH_DCT_64_V1';
export const DEFAULT_SIMILARITY_THRESHOLD = 10;
export const MAX_SIMILARITY_CANDIDATES = 500;
const DCT_SIZE = 32;
const HASH_GRID = 8;
const FLAT_STDDEV_EPSILON = 1.5;
const COS_TABLE = Array.from({
  length: HASH_GRID
}, (_, u) => Array.from({
  length: DCT_SIZE
}, (_, x) => Math.cos((2 * x + 1) * u * Math.PI / (2 * DCT_SIZE))));
const ALPHA = Array.from({
  length: HASH_GRID
}, (_, k) => k === 0 ? Math.SQRT1_2 : 1);
export const getSimilarityThreshold = () => {
  const raw = Number(process.env.PROOF_SIMILARITY_MAX_DISTANCE);
  if (Number.isInteger(raw) && raw >= 0 && raw <= 32) return raw;
  return DEFAULT_SIMILARITY_THRESHOLD;
};
export const computeSha256 = bytes => {
  if (!Buffer.isBuffer(bytes) || bytes.length === 0) {
    throw new ApiError(422, 'Cannot hash empty photo bytes', 'PROOF_INVALID');
  }
  return createHash('sha256').update(bytes).digest('hex');
};
export const computePerceptualHash = async imageBytes => {
  if (!Buffer.isBuffer(imageBytes) || imageBytes.length === 0) return null;
  const pixels = await sharp(imageBytes, {
    limitInputPixels: 20_000_000
  }).rotate().flatten({
    background: '#f5f3ee'
  }).resize(DCT_SIZE, DCT_SIZE, {
    fit: 'fill',
    kernel: 'lanczos3'
  }).greyscale().raw().toBuffer();
  if (pixels.length !== DCT_SIZE * DCT_SIZE) return null;
  let sum = 0;
  for (let i = 0; i < pixels.length; i += 1) sum += pixels[i];
  const mean = sum / pixels.length;
  let varianceSum = 0;
  for (let i = 0; i < pixels.length; i += 1) {
    const diff = pixels[i] - mean;
    varianceSum += diff * diff;
  }
  if (Math.sqrt(varianceSum / pixels.length) < FLAT_STDDEV_EPSILON) {
    return null;
  }

  // Separable 2D DCT-II for top-left 8x8 low-frequency coefficients
  const rowDct = new Float64Array(DCT_SIZE * HASH_GRID);
  for (let y = 0; y < DCT_SIZE; y += 1) {
    const rowOffset = y * DCT_SIZE;
    for (let u = 0; u < HASH_GRID; u += 1) {
      let acc = 0;
      const cosU = COS_TABLE[u];
      for (let x = 0; x < DCT_SIZE; x += 1) {
        acc += pixels[rowOffset + x] * cosU[x];
      }
      rowDct[y * HASH_GRID + u] = acc * ALPHA[u];
    }
  }
  const coeffs = new Float64Array(HASH_GRID * HASH_GRID);
  const acValues = [];
  for (let v = 0; v < HASH_GRID; v += 1) {
    const cosV = COS_TABLE[v];
    for (let u = 0; u < HASH_GRID; u += 1) {
      let acc = 0;
      for (let y = 0; y < DCT_SIZE; y += 1) {
        acc += rowDct[y * HASH_GRID + u] * cosV[y];
      }
      const val = acc * ALPHA[v] * 0.25;
      coeffs[v * HASH_GRID + u] = val;
      if (!(u === 0 && v === 0)) acValues.push(val);
    }
  }
  acValues.sort((a, b) => a - b);
  const mid = Math.floor(acValues.length / 2);
  const median = acValues.length % 2 === 1 ? acValues[mid] : (acValues[mid - 1] + acValues[mid]) / 2;
  let bits = 0n;
  for (let idx = 0; idx < HASH_GRID * HASH_GRID; idx += 1) {
    bits <<= 1n;
    if (idx !== 0 && coeffs[idx] > median) {
      bits |= 1n;
    }
  }
  return bits.toString(16).padStart(16, '0');
};
export const hammingDistanceHex64 = (hexA, hexB) => {
  if (typeof hexA !== 'string' || typeof hexB !== 'string' || hexA.length !== 16 || hexB.length !== 16) {
    return null;
  }
  let xor = BigInt(`0x${hexA}`) ^ BigInt(`0x${hexB}`);
  let distance = 0;
  while (xor > 0n) {
    xor &= xor - 1n;
    distance += 1;
  }
  return distance;
};
const formatMatchedReference = record => ({
  executionId: record.executionId,
  taskTitle: record.execution?.quest?.title ?? null,
  completedAt: record.execution?.completedAt ?? record.consumedAt ?? null
});
export const evaluateProofIntegrity = async (tx, {
  userId,
  executionId,
  contentSha256,
  normalizedSha256,
  perceptualHash
}) => {
  const hashClauses = [{
    contentSha256
  }];
  if (normalizedSha256) {
    hashClauses.push({
      normalizedSha256
    });
    hashClauses.push({
      contentSha256: normalizedSha256
    });
  }
  const exactMatch = await tx.proofConsumption.findFirst({
    where: {
      userId,
      executionId: {
        not: executionId
      },
      OR: hashClauses
    },
    orderBy: {
      consumedAt: 'asc'
    },
    select: {
      executionId: true,
      consumedAt: true,
      execution: {
        select: {
          completedAt: true,
          quest: {
            select: {
              title: true
            }
          }
        }
      }
    }
  });
  if (exactMatch) {
    return {
      status: 'EXACT_DUPLICATE',
      code: 'PROOF_DUPLICATE_EXACT',
      requiresAcknowledgement: false,
      matchedReference: formatMatchedReference(exactMatch)
    };
  }
  if (perceptualHash) {
    const threshold = getSimilarityThreshold();
    const recentConsumptions = await tx.proofConsumption.findMany({
      where: {
        userId,
        executionId: {
          not: executionId
        },
        perceptualHash: {
          not: null
        },
        perceptualAlgo: PERCEPTUAL_ALGO
      },
      orderBy: {
        consumedAt: 'desc'
      },
      take: MAX_SIMILARITY_CANDIDATES,
      select: {
        executionId: true,
        perceptualHash: true,
        consumedAt: true,
        execution: {
          select: {
            completedAt: true,
            quest: {
              select: {
                title: true
              }
            }
          }
        }
      }
    });
    let bestMatch = null;
    let bestDistance = Infinity;
    for (const candidate of recentConsumptions) {
      const distance = hammingDistanceHex64(perceptualHash, candidate.perceptualHash);
      if (distance !== null && distance < bestDistance) {
        bestDistance = distance;
        bestMatch = candidate;
      }
    }
    if (bestMatch && bestDistance <= threshold) {
      return {
        status: 'SIMILAR_PROOF',
        code: 'PROOF_SIMILAR_IMAGE',
        similarityDistance: bestDistance,
        similarityThreshold: threshold,
        algorithm: PERCEPTUAL_ALGO,
        requiresAcknowledgement: true,
        matchedReference: formatMatchedReference(bestMatch)
      };
    }
  }
  return {
    status: 'VALID_PROOF',
    code: 'PROOF_VALID',
    requiresAcknowledgement: false
  };
};
export const buildExactDuplicateError = evaluation => new ApiError(409, 'This proof photo has already been used to complete another task or habit occurrence', 'PROOF_DUPLICATE_EXACT', {
  integrityStatus: 'EXACT_DUPLICATE',
  matchedReference: evaluation?.matchedReference ?? null
});
export const buildSimilarProofError = evaluation => new ApiError(409, 'This proof photo closely resembles a previously submitted proof; confirm it is a new photo or choose another image', 'PROOF_SIMILAR_IMAGE', {
  integrityStatus: 'SIMILAR_PROOF',
  similarityDistance: evaluation?.similarityDistance ?? null,
  similarityThreshold: evaluation?.similarityThreshold ?? getSimilarityThreshold(),
  algorithm: evaluation?.algorithm ?? PERCEPTUAL_ALGO,
  requiresAcknowledgement: true,
  matchedReference: evaluation?.matchedReference ?? null
});
export const recordProofConsumption = async (tx, {
  userId,
  executionId,
  proofId,
  mediaId,
  contentSha256,
  normalizedSha256,
  perceptualHash,
  perceptualAlgo,
  consumedAt
}) => {
  try {
    return await tx.proofConsumption.create({
      data: {
        userId,
        executionId,
        proofId,
        mediaId,
        contentSha256,
        normalizedSha256: normalizedSha256 ?? null,
        uniqueScopeKey: contentSha256,
        normalizedUniqueKey: normalizedSha256 ?? null,
        perceptualHash: perceptualHash ?? null,
        perceptualAlgo: perceptualHash ? perceptualAlgo ?? PERCEPTUAL_ALGO : null,
        isHistoricalDuplicate: false,
        consumedAt: consumedAt ?? new Date()
      }
    });
  } catch (error) {
    if (error?.code === 'P2002') {
      const fallbackEval = await evaluateProofIntegrity(tx, {
        userId,
        executionId,
        contentSha256,
        normalizedSha256,
        perceptualHash: null
      });
      throw buildExactDuplicateError(fallbackEval);
    }
    throw error;
  }
};