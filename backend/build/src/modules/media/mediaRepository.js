// Authenticated LOCAL subset of VKhamNguyen's Media repository, 7cdcc435.
import prisma from "../../config/database.js";
import { PRIVATE_PROVIDER } from "./mediaStorageAdapter.js";
export const createMedia = (tx, userId, storageKey, {
  data,
  info
}, hashes = {}) => tx.media.create({
  data: {
    ownerUserId: userId,
    storageProvider: PRIVATE_PROVIDER,
    storageKey,
    mimeType: 'image/jpeg',
    sizeBytes: BigInt(data.length),
    width: info.width,
    height: info.height,
    contentSha256: hashes.contentSha256 ?? null,
    normalizedSha256: hashes.normalizedSha256 ?? null,
    perceptualHash: hashes.perceptualHash ?? null,
    perceptualAlgo: hashes.perceptualHash ? hashes.perceptualAlgo ?? null : null,
    status: 'READY'
  }
});
export const updateMediaHashes = (tx, mediaId, hashes) => (tx || prisma).media.update({
  where: {
    id: mediaId
  },
  data: {
    contentSha256: hashes.contentSha256,
    normalizedSha256: hashes.normalizedSha256 ?? null,
    perceptualHash: hashes.perceptualHash ?? null,
    perceptualAlgo: hashes.perceptualHash ? hashes.perceptualAlgo ?? null : null
  }
});
export const findMediaById = id => prisma.media.findUnique({
  where: {
    id
  }
});