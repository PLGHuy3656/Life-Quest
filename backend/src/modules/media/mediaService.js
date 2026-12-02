import { assertCurrentOccurrence } from '../schedules/occurrencePolicy.js'
import prisma from '../../config/database.js'
import ApiError from '../../common/errors/ApiError.js'
import { friendsRepository } from '../friends/friendsRepository.js'
import { proofsRepository } from '../proofs/proofsRepository.js'
import { createMedia, findMediaById } from './mediaRepository.js'
import {
  avatarPath, makeMessageStorageKey, makeSocialStorageKey, makeStorageKey, normalizePhoto, readStoredPhoto, removeUnreferencedFile, storePhoto
} from './mediaStorageAdapter.js'
import {
  buildExactDuplicateError,
  computePerceptualHash,
  computeSha256,
  evaluateProofIntegrity,
  PERCEPTUAL_ALGO
} from './proofIntegrityService.js'

const unavailable = () => new ApiError(404, 'Photo unavailable', 'MEDIA_NOT_FOUND')

const persistPhoto = async (photo, executionId, persist, customKey = null) => {
  const key = customKey || makeStorageKey(executionId)
  let writeAttempted = false
  let readyToCommit = false
  try {
    return await prisma.$transaction(async (tx) => {
      const result = await persist(tx, key, async () => {
        writeAttempted = true
        await storePhoto(key, photo.data)
      })
      readyToCommit = true
      return result
    })
  } catch (error) {
    if (writeAttempted && !readyToCommit && error.code !== 'EEXIST') {
      // The transaction body failed before it could commit. Also verify that no metadata is visible.
      try {
        const recorded = await prisma.media.findUnique({ where: { storageKey: key }, select: { id: true } })
        if (!recorded) await removeUnreferencedFile(key)
      } catch (cleanupError) {
        if (cleanupError.code !== 'ENOENT') {
          process.emitWarning('Deferred cleanup after a photo write failure', { code: 'MEDIA_CLEANUP_DEFERRED' })
        }
      }
    } else if (writeAttempted && readyToCommit) {
      process.emitWarning('Retained photo after an unconfirmed commit', { code: 'MEDIA_COMMIT_UNCONFIRMED' })
    }
    if (error instanceof ApiError) throw error
    throw new ApiError(503, 'Unable to save photo; please retry', 'MEDIA_SAVE_FAILED')
  }
}

export const putAvatar = async (userId, bytes, mime) => {
  const photo = await normalizePhoto(bytes, mime, true)
  const hashes = {
    contentSha256: computeSha256(bytes),
    normalizedSha256: computeSha256(photo.data)
  }
  return persistPhoto(photo, null, async (tx, key, write) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`avatar:${userId}`}))`
    await write()
    const media = await createMedia(tx, userId, key, photo, hashes)
    const avatarUrl = avatarPath(media.id)
    await tx.userProfile.update({ where: { userId }, data: { avatarUrl } })
    return { avatarUrl }
  })
}

export const removeAvatar = async (userId) => {
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`avatar:${userId}`}))`
    await tx.userProfile.update({ where: { userId }, data: { avatarUrl: null } })
  })
  return { avatarUrl: null }
}

// Upload a private Social post image under LOCAL_PRIVATE_V1.
// Explicitly exempt from Task/Habit ProofConsumption duplicate blocking.
export const uploadSocialPhoto = async (userId, bytes, mime) => {
  const photo = await normalizePhoto(bytes, mime, false)
  const hashes = {
    contentSha256: computeSha256(bytes),
    normalizedSha256: computeSha256(photo.data)
  }
  const key = makeSocialStorageKey(userId)
  return persistPhoto(photo, null, async (tx, storageKey, write) => {
    await write()
    const media = await createMedia(tx, userId, storageKey, photo, hashes)
    return {
      id: media.id,
      mimeType: media.mimeType,
      sizeBytes: String(media.sizeBytes),
      width: media.width,
      height: media.height,
      previewUrl: avatarPath(media.id)
    }
  }, key)
}

export const uploadExecutionPhoto = async (userId, executionId, bytes, mime) => {
  const initial = await prisma.questExecution.findFirst({ where: { id: executionId, userId } })
  if (!initial) throw unavailable()
  const photo = await normalizePhoto(bytes, mime, false)
  const contentSha256 = computeSha256(bytes)
  const normalizedSha256 = computeSha256(photo.data)
  const perceptualHash = await computePerceptualHash(photo.data)
  const hashes = {
    contentSha256,
    normalizedSha256,
    perceptualHash,
    perceptualAlgo: perceptualHash ? PERCEPTUAL_ALGO : null
  }

  return persistPhoto(photo, executionId, async (tx, key, write) => {
    // Deterministic lock ordering: proof_user first, then quest_exec
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`proof_user:${userId}`}))`
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`quest_exec:${initial.questId}`}))`
    const execution = await tx.questExecution.findUnique({ where: { id: executionId }, include: { quest: true, schedule: true } })
    if (execution?.status !== 'IN_PROGRESS' || execution.quest.deletedAt || execution.quest.status !== 'ACTIVE') {
      throw new ApiError(409, 'An active execution must be started before attaching a photo', 'PROOF_EXECUTION_INACTIVE')
    }
    const schedule = execution.schedule?.scheduleType === 'RECURRING'
      ? execution.schedule
      : await tx.questSchedule.findFirst({ where: { questId: execution.questId, scheduleType: 'RECURRING', isActive: true } })
    if (schedule) assertCurrentOccurrence(schedule, execution)

    const integrity = await evaluateProofIntegrity(tx, {
      userId,
      executionId,
      contentSha256,
      normalizedSha256,
      perceptualHash
    })
    if (integrity.status === 'EXACT_DUPLICATE') {
      throw buildExactDuplicateError(integrity)
    }

    const existing = await proofsRepository.findValidPhoto(executionId, userId, tx)
    if (existing) {
      const sameUpload = existing.media.contentSha256 === contentSha256 ||
        (existing.media.normalizedSha256 && existing.media.normalizedSha256 === normalizedSha256)
      if (sameUpload) {
        return { ...photoRef(existing), integrity }
      }
      // Replacing an unconsumed proof on an IN_PROGRESS execution
      await proofsRepository.softDeleteProof(existing.id, tx)
    }

    await write()
    const media = await createMedia(tx, userId, key, photo, hashes)
    const proof = await proofsRepository.createProof({ executionId, mediaId: media.id, visibility: 'PRIVATE' }, tx)
    return { ...photoRef(proof), integrity }
  })
}

export const photoRef = (proof) => ({ id: proof.id, mediaId: proof.mediaId, url: avatarPath(proof.mediaId) })

export const uploadMessagePhoto = async (userId, bytes, mime) => {
  const photo = await normalizePhoto(bytes, mime, false)
  const hashes = { contentSha256: computeSha256(bytes), normalizedSha256: computeSha256(photo.data) }
  return persistPhoto(photo, null, async (tx, key, write) => {
    await write()
    const media = await createMedia(tx, userId, key, photo, hashes)
    return { mediaId: media.id }
  }, makeMessageStorageKey())
}

export const getPhoto = async (viewerId, id, allowMessage = false) => {
  const media = await findMediaById(id)
  if (!media) throw unavailable()
  if (media.storageKey.startsWith('avatars/')) {
    const owner = await prisma.user.findUnique({
      where: { id: media.ownerUserId },
      select: { status: true, profile: { select: { avatarUrl: true } }, settings: { select: { privacyMode: true } } }
    })
    if (owner?.status !== 'ACTIVE' || owner.profile?.avatarUrl !== avatarPath(id)) throw unavailable()
    if (media.ownerUserId !== viewerId) {
      const relationship = await friendsRepository.findRelationshipBetween(viewerId, media.ownerUserId)
      const privacy = owner.settings?.privacyMode ?? 'FRIENDS'
      if (relationship?.status === 'BLOCKED' ||
          (privacy !== 'PUBLIC' && !(privacy === 'FRIENDS' && relationship?.status === 'ACCEPTED'))) throw unavailable()
    }
  } else if (media.storageKey.startsWith('messages/') && allowMessage && process.env.MESSENGER_ENABLED === 'true') {
    const attachments = await prisma.messageAttachment.findMany({
      where: { mediaId: id, message: { deletedAt: null, recalledAt: null } },
      include: { message: { include: { conversation: true } } }
    })
    for (const attachment of attachments) {
      const data = await prisma.$transaction(async (tx) => {
        const conversationId = attachment.message.conversationId
        await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', 'messenger:conversation:' + conversationId)
        const current = await tx.messageAttachment.findFirst({ where: { id: attachment.id, mediaId: id,
          message: { deletedAt: null, recalledAt: null, conversation: { dissolvedAt: null } } }, include: { message: { include: { conversation: true } } } })
        if (!current) return null
        const member = await tx.conversationMember.findUnique({
          where: { conversationId_userId: { conversationId, userId: viewerId } }
        })
        if (!member || member.leftAt || (current.message.conversation.type === 'GROUP' && current.message.createdAt < member.joinedAt)) return null
        return readStoredPhoto(media, true)
      })
      if (data) return data
    }
    throw unavailable()
  } else if (media.storageKey.startsWith('proofs/')) {
    if (media.ownerUserId !== viewerId) throw unavailable()
    const executionId = media.storageKey.split('/')[1]
    const attached = await prisma.questProof.findFirst({
      where: { mediaId: id, executionId, visibility: 'PRIVATE', deletedAt: null, execution: { userId: viewerId } }
    })
    if (!attached) throw unavailable()
  } else if (media.storageKey.startsWith('social/')) {
    // Direct /api/v1/media/:id access to social photos is owner-only (for composer preview).
    // Friends/viewers must retrieve via /api/v1/posts/:postId/media/:mediaId/content with post visibility checks.
    if (media.ownerUserId !== viewerId) throw unavailable()
  } else throw unavailable()
  const data = await readStoredPhoto(media, true)
  if (!data) throw unavailable()
  return data
}

export const getSharedProofPhoto = async (viewerId, mediaId, messageId) => {
  if (!messageId || typeof messageId !== 'string') throw unavailable()
  const media = await findMediaById(mediaId)
  if (!media || !media.storageKey.startsWith('proofs/')) throw unavailable()

  const data = await prisma.$transaction(async (tx) => {
    const msg = await tx.message.findFirst({
      where: {
        id: messageId,
        deletedAt: null,
        recalledAt: null,
        activityRefType: 'COMPLETED_EXECUTION',
        activityRefId: { not: null },
        conversation: { dissolvedAt: null }
      },
      include: { conversation: true }
    })
    if (!msg) return null
    const includeProof = Boolean(msg.metadata && typeof msg.metadata === 'object' && msg.metadata.includeProof)
    if (!includeProof) return null

    await tx.$executeRawUnsafe('SELECT pg_advisory_xact_lock(hashtext($1))', 'messenger:conversation:' + msg.conversationId)
    const member = await tx.conversationMember.findUnique({
      where: { conversationId_userId: { conversationId: msg.conversationId, userId: viewerId } }
    })
    if (!member || member.leftAt || (msg.conversation.type === 'GROUP' && msg.createdAt < member.joinedAt)) {
      return null
    }

    const proof = await tx.questProof.findFirst({
      where: {
        executionId: msg.activityRefId,
        mediaId,
        deletedAt: null,
        execution: { status: 'COMPLETED', quest: { deletedAt: null } }
      }
    })
    if (!proof) return null
    return readStoredPhoto(media, true)
  })

  if (!data) throw unavailable()
  return data
}

/**
 * Resource-specific ACL for Album media retrieval (INT-01G).
 * Never weakens owner-only /api/v1/media/:mediaId.
 * Validates: album existence, viewer authorization (owner OR accepted non-blocked friend on FRIENDS album),
 * actual album-media association (AlbumItem or coverMediaId), and owner media eligibility.
 */
export const getAlbumMediaPhoto = async (viewerId, albumId, mediaId) => {
  const album = await prisma.album.findUnique({
    where: { id: albumId },
    select: { id: true, userId: true, visibility: true, coverMediaId: true }
  })
  if (!album) throw unavailable()

  if (album.userId !== viewerId) {
    if (album.visibility !== 'FRIENDS') throw unavailable()
    const rel = await friendsRepository.findRelationshipBetween(viewerId, album.userId)
    if (!rel || rel.status !== 'ACCEPTED') throw unavailable()
  }

  const isCover = album.coverMediaId === mediaId
  if (!isCover) {
    const assoc = await prisma.albumItem.findUnique({
      where: { albumId_mediaId: { albumId, mediaId } },
      select: { id: true }
    })
    if (!assoc) throw unavailable()
  }

  const media = await findMediaById(mediaId)
  if (!media || media.ownerUserId !== album.userId || media.status !== 'READY' || media.deletedAt) {
    throw unavailable()
  }
  if (media.storageKey.startsWith('avatars/') || media.storageKey.startsWith('messages/')) {
    throw unavailable()
  }

  const data = await readStoredPhoto(media, true)
  if (!data) throw unavailable()
  return data
}

/**
 * Resource-specific ACL for Close-Friend Moment media retrieval (INT-01G).
 * Validates: moment existence (not deleted), viewer authorization (author OR accepted non-blocked friend on FRIENDS moment),
 * and owned ready media.
 */
export const getMomentMediaPhoto = async (viewerId, momentId) => {
  const moment = await prisma.moment.findFirst({
    where: { id: momentId, deletedAt: null },
    select: { id: true, userId: true, mediaId: true, visibility: true }
  })
  if (!moment) throw unavailable()

  if (moment.userId !== viewerId) {
    if (moment.visibility !== 'FRIENDS') throw unavailable()
    const rel = await friendsRepository.findRelationshipBetween(viewerId, moment.userId)
    if (!rel || rel.status !== 'ACCEPTED') throw unavailable()
  }

  const media = await findMediaById(moment.mediaId)
  if (!media || media.ownerUserId !== moment.userId || media.status !== 'READY' || media.deletedAt) {
    throw unavailable()
  }
  if (media.storageKey.startsWith('avatars/') || media.storageKey.startsWith('messages/')) {
    throw unavailable()
  }

  const data = await readStoredPhoto(media, true)
  if (!data) throw unavailable()
  return data
}
