import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { readStoredPhoto } from "../modules/media/mediaStorageAdapter.js";
import { computePerceptualHash, computeSha256, PERCEPTUAL_ALGO } from "../modules/media/proofIntegrityService.js";

/**
 * Idempotent historical proof backfill for INT-01C.1.
 * - Preserves original image bytes, storageKey, Media IDs, completed executions, and XP/Coin rewards.
 * - Marks first historical consumption per (userId, hash) as active (uniqueScopeKey populated)
 *   to block future reuse after activation.
 * - Marks subsequent historical duplicates with isHistoricalDuplicate = true and NULL unique keys
 *   so historical data never breaks unique constraints or gets retroactively penalized.
 * - Never fabricates hashes for missing or inaccessible files.
 */
export async function runProofIntegrityBackfill(prismaClient, {
  dryRun = false
} = {}) {
  const summary = {
    dryRun,
    totalCompletedExecutionsWithProofs: 0,
    alreadyIndexed: 0,
    indexedActive: 0,
    indexedHistoricalDuplicates: 0,
    missingFiles: [],
    errors: []
  };
  const executions = await prismaClient.questExecution.findMany({
    where: {
      status: 'COMPLETED',
      proofs: {
        some: {
          deletedAt: null
        }
      }
    },
    orderBy: [{
      completedAt: 'asc'
    }, {
      createdAt: 'asc'
    }],
    include: {
      proofs: {
        where: {
          deletedAt: null
        },
        orderBy: {
          createdAt: 'desc'
        },
        include: {
          media: true
        }
      },
      proofConsumption: true
    }
  });
  summary.totalCompletedExecutionsWithProofs = executions.length;
  const dryRunSeen = new Set();
  for (const execution of executions) {
    if (execution.proofConsumption) {
      summary.alreadyIndexed += 1;
      continue;
    }
    let chosenProof = null;
    let storedBytes = null;
    for (const proof of execution.proofs) {
      const bytes = await readStoredPhoto(proof.media, true);
      if (bytes) {
        chosenProof = proof;
        storedBytes = bytes;
        break;
      }
    }
    if (!chosenProof || !storedBytes) {
      summary.missingFiles.push({
        executionId: execution.id,
        userId: execution.userId,
        proofIds: execution.proofs.map(p => p.id),
        mediaIds: execution.proofs.map(p => p.mediaId)
      });
      continue;
    }
    try {
      const storedSha256 = computeSha256(storedBytes);
      const contentSha256 = chosenProof.media.contentSha256 ?? storedSha256;
      const normalizedSha256 = chosenProof.media.normalizedSha256 ?? storedSha256;
      const perceptualHash = chosenProof.media.perceptualHash ?? (await computePerceptualHash(storedBytes));
      const perceptualAlgo = perceptualHash ? chosenProof.media.perceptualAlgo ?? PERCEPTUAL_ALGO : null;
      const existingActive = await prismaClient.proofConsumption.findFirst({
        where: {
          userId: execution.userId,
          isHistoricalDuplicate: false,
          OR: [{
            uniqueScopeKey: contentSha256
          }, {
            normalizedUniqueKey: normalizedSha256
          }, {
            uniqueScopeKey: normalizedSha256
          }]
        },
        select: {
          id: true,
          executionId: true
        }
      });
      const isHistoricalDuplicate = Boolean(existingActive) || dryRun && (dryRunSeen.has(`${execution.userId}:${contentSha256}`) || dryRunSeen.has(`${execution.userId}:${normalizedSha256}`));
      if (dryRun && !isHistoricalDuplicate) {
        dryRunSeen.add(`${execution.userId}:${contentSha256}`);
        dryRunSeen.add(`${execution.userId}:${normalizedSha256}`);
      }
      if (!dryRun) {
        await prismaClient.$transaction(async tx => {
          await tx.media.update({
            where: {
              id: chosenProof.media.id
            },
            data: {
              contentSha256,
              normalizedSha256,
              perceptualHash,
              perceptualAlgo
            }
          });
          await tx.proofConsumption.create({
            data: {
              userId: execution.userId,
              executionId: execution.id,
              proofId: chosenProof.id,
              mediaId: chosenProof.media.id,
              contentSha256,
              normalizedSha256,
              uniqueScopeKey: isHistoricalDuplicate ? null : contentSha256,
              normalizedUniqueKey: isHistoricalDuplicate ? null : normalizedSha256,
              perceptualHash,
              perceptualAlgo,
              isHistoricalDuplicate,
              consumedAt: execution.completedAt ?? execution.updatedAt ?? new Date()
            }
          });
        });
      }
      if (isHistoricalDuplicate) {
        summary.indexedHistoricalDuplicates += 1;
      } else {
        summary.indexedActive += 1;
      }
    } catch (error) {
      summary.errors.push({
        executionId: execution.id,
        mediaId: chosenProof.media.id,
        message: error?.message ?? 'Unknown error'
      });
    }
  }
  return summary;
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const {
    default: prisma
  } = await import('../config/database.js');
  const dryRun = process.argv.includes('--dry-run');
  try {
    const result = await runProofIntegrityBackfill(prisma, {
      dryRun
    });
    process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  } finally {
    await prisma.$disconnect();
  }
}