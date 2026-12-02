import prisma from '../../config/database.js'
import ApiError from '../../common/errors/ApiError.js'
import { eventBus } from '../../common/events/eventBus.js'
import { EVENT_TYPES } from '../../common/events/eventTypes.js'
import { outboxRepository } from '../outbox/outboxRepository.js'
import { isOutboxV2Enabled } from '../outbox/outboxContract.js'
import { friendsRepository } from '../friends/friendsRepository.js'
import { uploadSocialPhoto } from '../media/mediaService.js'

const MAX_LIMIT = 50
const clampLimit = (v, def = 24) => Math.max(1, Math.min(MAX_LIMIT, Number(v) || def))
const clampPage = (v) => Math.max(1, Number(v) || 1)

function emitSafe(type, payload) {
  try {
    eventBus.emit(type, payload)
  } catch {
    // Domain state already committed
  }
}

async function getAcceptedFriendIds(userId) {
  const rows = await prisma.friendship.findMany({
    where: {
      status: 'ACCEPTED',
      OR: [{ requesterId: userId }, { receiverId: userId }]
    },
    select: { requesterId: true, receiverId: true }
  })
  return rows.map((r) => (r.requesterId === userId ? r.receiverId : r.requesterId))
}

async function assertEligibleOwnedMediaTx(tx, userId, mediaId) {
  const media = await tx.media.findUnique({
    where: { id: mediaId },
    include: {
      messageAttachments: { select: { id: true }, take: 1 }
    }
  })
  if (!media || media.status !== 'READY' || media.deletedAt) {
    throw new ApiError(404, 'Media not found or unavailable', 'MEDIA_NOT_FOUND')
  }
  if (media.ownerUserId !== userId) {
    throw new ApiError(403, 'You can only attach media you own', 'MEDIA_FORBIDDEN')
  }
  if (
    media.storageKey.startsWith('avatars/') ||
    media.storageKey.startsWith('messages/') ||
    media.messageAttachments.length > 0
  ) {
    throw new ApiError(400, 'Avatar and Messenger attachment media are not eligible for albums or moments', 'MEDIA_INELIGIBLE')
  }
  return media
}

async function assertFriendViewAllowed(viewerId, ownerId) {
  if (viewerId === ownerId) return { isOwner: true }
  const rel = await friendsRepository.findRelationshipBetween(viewerId, ownerId)
  if (!rel || rel.status !== 'ACCEPTED') {
    throw new ApiError(403, 'Not authorized to view this user\'s media', 'FORBIDDEN')
  }
  return { isOwner: false }
}

function classifyLibraryMedia(m) {
  if (m.proofs?.length > 0) return 'PROOF'
  if (m.moments?.length > 0) return 'MOMENT'
  if (m.socialPosts?.length > 0) return 'SOCIAL'
  return 'ALBUM'
}

function formatAlbumSummary(album, viewerId) {
  const isOwner = album.userId === viewerId
  const coverMediaId = album.coverMediaId || album.items?.[0]?.mediaId || null
  return {
    id: album.id,
    userId: album.userId,
    isOwner,
    title: album.title,
    description: album.description,
    visibility: album.visibility,
    coverMediaId,
    coverUrl: coverMediaId ? `/api/v1/media/albums/${album.id}/media/${coverMediaId}` : null,
    itemCount: album._count?.items ?? album.items?.length ?? 0,
    owner: album.owner
      ? {
        userId: album.owner.id,
        username: album.owner.username,
        displayName: album.owner.profile?.displayName || album.owner.username,
        avatarUrl: album.owner.profile?.avatarUrl || null
      }
      : undefined,
    createdAt: album.createdAt.toISOString(),
    updatedAt: album.updatedAt.toISOString()
  }
}

// =========================================================================
// A. PERSONAL MEDIA LIBRARY & PROOF PHOTO LIBRARY
// =========================================================================

async function listPersonalMediaLibrary(userId, query = {}) {
  const sourceFilter = typeof query.source === 'string' ? query.source.toUpperCase() : 'ALL'
  const page = clampPage(query.page)
  const limit = clampLimit(query.limit, 30)

  const where = {
    ownerUserId: userId,
    status: 'READY',
    deletedAt: null,
    NOT: [
      { storageKey: { startsWith: 'avatars/' } },
      { storageKey: { startsWith: 'messages/' } }
    ],
    messageAttachments: { none: {} }
  }

  if (sourceFilter === 'PROOF') where.proofs = { some: { deletedAt: null } }
  else if (sourceFilter === 'SOCIAL') where.socialPosts = { some: {} }
  else if (sourceFilter === 'MOMENT') where.moments = { some: { deletedAt: null } }
  else if (sourceFilter === 'ALBUM') where.albumItems = { some: {} }

  const [total, rows] = await Promise.all([
    prisma.media.count({ where }),
    prisma.media.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: {
        proofs: {
          where: { deletedAt: null },
          take: 1,
          include: {
            execution: {
              select: {
                id: true,
                questId: true,
                completedAt: true,
                status: true,
                quest: {
                  select: {
                    id: true,
                    title: true,
                    status: true,
                    schedules: { where: { scheduleType: 'RECURRING' }, select: { id: true }, take: 1 }
                  }
                }
              }
            }
          }
        },
        socialPosts: { select: { postId: true }, take: 1 },
        moments: { where: { deletedAt: null }, select: { id: true }, take: 1 },
        _count: { select: { albumItems: true, moments: true } }
      }
    })
  ])

  return {
    items: rows.map((m) => {
      const source = classifyLibraryMedia(m)
      const proof = m.proofs[0] || null
      return {
        id: m.id,
        source,
        mimeType: m.mimeType,
        width: m.width,
        height: m.height,
        url: `/api/v1/media/${m.id}`,
        createdAt: m.createdAt.toISOString(),
        albumCount: m._count.albumItems,
        momentCount: m._count.moments,
        proofMeta: proof?.execution
          ? {
            executionId: proof.execution.id,
            questId: proof.execution.questId,
            activityTitle: proof.execution.quest?.title || 'Nhiệm vụ',
            classification: (proof.execution.quest?.schedules?.length ?? 0) > 0 ? 'HABIT' : 'TASK',
            completedAt: proof.execution.completedAt?.toISOString() ?? m.createdAt.toISOString(),
            questStatus: proof.execution.quest?.status || 'ACTIVE'
          }
          : null,
        socialPostId: m.socialPosts[0]?.postId ?? null
      }
    }),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) }
  }
}

async function listProofPhotoLibrary(userId, query = {}) {
  const kindFilter = typeof query.kind === 'string' ? query.kind.toUpperCase() : 'ALL'
  const page = clampPage(query.page)
  const limit = clampLimit(query.limit, 30)

  const proofs = await prisma.questProof.findMany({
    where: {
      deletedAt: null,
      media: { ownerUserId: userId, status: 'READY', deletedAt: null },
      execution: { userId }
    },
    orderBy: { createdAt: 'desc' },
    include: {
      media: { select: { id: true, width: true, height: true, createdAt: true } },
      execution: {
        select: {
          id: true,
          questId: true,
          status: true,
          completedAt: true,
          quest: {
            select: {
              id: true,
              title: true,
              status: true,
              schedules: { where: { scheduleType: 'RECURRING' }, select: { id: true }, take: 1 }
            }
          }
        }
      }
    }
  })

  const mapped = proofs
    .map((p) => {
      const classification = (p.execution.quest?.schedules?.length ?? 0) > 0 ? 'HABIT' : 'TASK'
      return {
        proofId: p.id,
        mediaId: p.mediaId,
        executionId: p.executionId,
        questId: p.execution.questId,
        activityTitle: p.execution.quest?.title || 'Hoạt động',
        classification,
        questStatus: p.execution.quest?.status || 'ACTIVE',
        executionStatus: p.execution.status,
        completedAt: p.execution.completedAt?.toISOString() ?? p.createdAt.toISOString(),
        proofUrl: `/api/v1/media/${p.mediaId}`,
        width: p.media.width,
        height: p.media.height
      }
    })
    .filter((item) => kindFilter === 'ALL' || item.classification === kindFilter)

  const total = mapped.length
  const start = (page - 1) * limit
  return {
    items: mapped.slice(start, start + limit),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) }
  }
}

// =========================================================================
// B. ALBUM DOMAIN (PRIVATE DEFAULT, FRIENDS OPT-IN, SAFE NON-CASCADING DELETE)
// =========================================================================

async function createAlbum(userId, { title, description = null, visibility = 'PRIVATE', coverMediaId = null }) {
  if (visibility !== 'PRIVATE' && visibility !== 'FRIENDS') {
    throw new ApiError(400, 'Album visibility must be PRIVATE or FRIENDS', 'INVALID_VISIBILITY')
  }

  const album = await prisma.$transaction(async (tx) => {
    if (coverMediaId) {
      await assertEligibleOwnedMediaTx(tx, userId, coverMediaId)
    }
    const created = await tx.album.create({
      data: {
        userId,
        title: title.trim(),
        description: description ? description.trim() : null,
        visibility,
        coverMediaId: coverMediaId || null
      },
      include: {
        owner: { select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } },
        _count: { select: { items: true } }
      }
    })
    if (coverMediaId) {
      await tx.albumItem.create({
        data: { albumId: created.id, mediaId: coverMediaId, position: 0 }
      })
    }
    if (visibility === 'FRIENDS' && isOutboxV2Enabled()) {
      const frs = await tx.friendship.findMany({
        where: { status: 'ACCEPTED', OR: [{ requesterId: userId }, { receiverId: userId }] },
        select: { requesterId: true, receiverId: true }
      })
      const friendIds = frs.map((f) => (f.requesterId === userId ? f.receiverId : f.requesterId))
      if (friendIds.length > 0) {
        await outboxRepository.enqueueOutboxEvent(tx, {
          eventType: EVENT_TYPES.ALBUM_SHARED,
          actorId: userId,
          audienceUserIds: friendIds,
          resourceType: 'ALBUM',
          resourceId: created.id,
          idempotencyKey: `album_shared:${created.id}`,
          payload: {
            albumId: created.id,
            ownerId: userId,
            ownerName: created.owner?.profile?.displayName || created.owner?.username,
            albumTitle: created.title
          }
        })
      }
    }
    return created
  })

  if (visibility === 'FRIENDS') {
    const friendUserIds = await getAcceptedFriendIds(userId)
    emitSafe(EVENT_TYPES.ALBUM_SHARED, {
      eventId: `album_shared:${album.id}`,
      albumId: album.id,
      ownerId: userId,
      ownerName: album.owner?.profile?.displayName || album.owner?.username,
      title: album.title,
      friendUserIds
    })
  }

  return formatAlbumSummary(album, userId)
}

async function listOwnAlbums(userId) {
  const albums = await prisma.album.findMany({
    where: { userId },
    orderBy: { updatedAt: 'desc' },
    include: {
      owner: { select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } },
      items: { orderBy: [{ position: 'asc' }, { addedAt: 'desc' }], take: 1, select: { mediaId: true } },
      _count: { select: { items: true } }
    }
  })
  return albums.map((a) => formatAlbumSummary(a, userId))
}

async function listFriendAlbums(viewerId, targetUserId) {
  const { isOwner } = await assertFriendViewAllowed(viewerId, targetUserId)
  const albums = await prisma.album.findMany({
    where: {
      userId: targetUserId,
      ...(isOwner ? {} : { visibility: 'FRIENDS' })
    },
    orderBy: { updatedAt: 'desc' },
    include: {
      owner: { select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } },
      items: { orderBy: [{ position: 'asc' }, { addedAt: 'desc' }], take: 1, select: { mediaId: true } },
      _count: { select: { items: true } }
    }
  })
  return albums.map((a) => formatAlbumSummary(a, viewerId))
}

async function getAlbumDetail(viewerId, albumId) {
  const album = await prisma.album.findUnique({
    where: { id: albumId },
    include: {
      owner: { select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } },
      items: {
        orderBy: [{ position: 'asc' }, { addedAt: 'desc' }],
        include: {
          media: {
            include: {
              proofs: {
                where: { deletedAt: null },
                take: 1,
                include: {
                  execution: {
                    select: {
                      id: true,
                      questId: true,
                      completedAt: true,
                      quest: {
                        select: {
                          title: true,
                          schedules: { where: { scheduleType: 'RECURRING' }, select: { id: true }, take: 1 }
                        }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      },
      _count: { select: { items: true } }
    }
  })
  if (!album) throw new ApiError(404, 'Album not found', 'ALBUM_NOT_FOUND')

  const isOwner = album.userId === viewerId
  if (!isOwner) {
    if (album.visibility !== 'FRIENDS') {
      throw new ApiError(403, 'You do not have permission to view this album', 'FORBIDDEN')
    }
    const rel = await friendsRepository.findRelationshipBetween(viewerId, album.userId)
    if (!rel || rel.status !== 'ACCEPTED') {
      throw new ApiError(403, 'You do not have permission to view this album', 'FORBIDDEN')
    }
  }

  return {
    ...formatAlbumSummary(album, viewerId),
    items: album.items
      .filter((it) => it.media && it.media.status === 'READY' && !it.media.deletedAt)
      .map((it) => {
        const proof = it.media.proofs[0] || null
        return {
          id: it.id,
          albumId: it.albumId,
          mediaId: it.mediaId,
          caption: it.caption,
          position: it.position,
          addedAt: it.addedAt.toISOString(),
          url: `/api/v1/media/albums/${album.id}/media/${it.mediaId}`,
          width: it.media.width,
          height: it.media.height,
          isCover: album.coverMediaId === it.mediaId,
          source: proof ? 'PROOF' : 'ALBUM',
          // Only expose private questId navigation to the owner
          ownerProofMeta: isOwner && proof?.execution
            ? {
              executionId: proof.execution.id,
              questId: proof.execution.questId,
              activityTitle: proof.execution.quest?.title || 'Hoạt động',
              classification: (proof.execution.quest?.schedules?.length ?? 0) > 0 ? 'HABIT' : 'TASK',
              completedAt: proof.execution.completedAt?.toISOString() ?? it.addedAt.toISOString()
            }
            : null
        }
      })
  }
}

async function updateAlbum(userId, albumId, patch) {
  if (patch.visibility !== undefined && patch.visibility !== 'PRIVATE' && patch.visibility !== 'FRIENDS') {
    throw new ApiError(400, 'Album visibility must be PRIVATE or FRIENDS', 'INVALID_VISIBILITY')
  }

  const { updated, newlyShared } = await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`album:${albumId}`}))`
    const existing = await tx.album.findUnique({ where: { id: albumId } })
    if (!existing) throw new ApiError(404, 'Album not found', 'ALBUM_NOT_FOUND')
    if (existing.userId !== userId) throw new ApiError(403, 'Only the album owner can edit this album', 'FORBIDDEN')

    if (patch.coverMediaId) {
      await assertEligibleOwnedMediaTx(tx, userId, patch.coverMediaId)
      const inAlbum = await tx.albumItem.findUnique({
        where: { albumId_mediaId: { albumId, mediaId: patch.coverMediaId } }
      })
      if (!inAlbum) {
        throw new ApiError(400, 'Cover photo must be an item inside this album', 'INVALID_COVER_MEDIA')
      }
    }

    const next = await tx.album.update({
      where: { id: albumId },
      data: {
        ...(patch.title !== undefined ? { title: patch.title.trim() } : {}),
        ...(patch.description !== undefined ? { description: patch.description ? patch.description.trim() : null } : {}),
        ...(patch.visibility !== undefined ? { visibility: patch.visibility } : {}),
        ...(patch.coverMediaId !== undefined ? { coverMediaId: patch.coverMediaId || null } : {})
      },
      include: {
        owner: { select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } },
        items: { orderBy: [{ position: 'asc' }, { addedAt: 'desc' }], take: 1, select: { mediaId: true } },
        _count: { select: { items: true } }
      }
    })
    return { updated: next, newlyShared: existing.visibility !== 'FRIENDS' && next.visibility === 'FRIENDS' }
  })

  if (newlyShared) {
    const friendUserIds = await getAcceptedFriendIds(userId)
    emitSafe(EVENT_TYPES.ALBUM_SHARED, {
      eventId: `album_shared:${updated.id}:${updated.updatedAt.toISOString()}`,
      albumId: updated.id,
      ownerId: userId,
      ownerName: updated.owner?.profile?.displayName || updated.owner?.username,
      title: updated.title,
      friendUserIds
    })
  }

  return formatAlbumSummary(updated, userId)
}

async function deleteAlbum(userId, albumId) {
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`album:${albumId}`}))`
    const existing = await tx.album.findUnique({ where: { id: albumId } })
    if (!existing) throw new ApiError(404, 'Album not found', 'ALBUM_NOT_FOUND')
    if (existing.userId !== userId) throw new ApiError(403, 'Only the album owner can delete this album', 'FORBIDDEN')
    // Deleting Album cascades ONLY to AlbumItem rows — NEVER deletes underlying Media or QuestProof bytes!
    await tx.album.delete({ where: { id: albumId } })
  })
  return { deleted: true, albumId }
}

async function addAlbumItem(userId, albumId, { mediaId, caption = null }) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`album:${albumId}`}))`
    const album = await tx.album.findUnique({ where: { id: albumId } })
    if (!album) throw new ApiError(404, 'Album not found', 'ALBUM_NOT_FOUND')
    if (album.userId !== userId) throw new ApiError(403, 'Only the album owner can add items', 'FORBIDDEN')

    await assertEligibleOwnedMediaTx(tx, userId, mediaId)

    const dup = await tx.albumItem.findUnique({ where: { albumId_mediaId: { albumId, mediaId } } })
    if (dup) {
      throw new ApiError(409, 'This photo is already in the album', 'ALBUM_ITEM_ALREADY_EXISTS')
    }

    const last = await tx.albumItem.findFirst({
      where: { albumId },
      orderBy: { position: 'desc' },
      select: { position: true }
    })
    const position = last ? last.position + 1 : 0

    const item = await tx.albumItem.create({
      data: {
        albumId,
        mediaId,
        caption: caption ? caption.trim() : null,
        position
      }
    })

    if (!album.coverMediaId) {
      await tx.album.update({ where: { id: albumId }, data: { coverMediaId: mediaId } })
    } else {
      await tx.album.update({ where: { id: albumId }, data: { updatedAt: new Date() } })
    }

    return {
      id: item.id,
      albumId: item.albumId,
      mediaId: item.mediaId,
      caption: item.caption,
      position: item.position,
      addedAt: item.addedAt.toISOString(),
      url: `/api/v1/media/albums/${albumId}/media/${mediaId}`
    }
  })
}

async function removeAlbumItem(userId, albumId, itemId) {
  await prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`album:${albumId}`}))`
    const album = await tx.album.findUnique({ where: { id: albumId } })
    if (!album) throw new ApiError(404, 'Album not found', 'ALBUM_NOT_FOUND')
    if (album.userId !== userId) throw new ApiError(403, 'Only the album owner can remove items', 'FORBIDDEN')

    const item = await tx.albumItem.findFirst({ where: { id: itemId, albumId } })
    if (!item) throw new ApiError(404, 'Album item not found', 'ALBUM_ITEM_NOT_FOUND')

    // Removes ONLY the AlbumItem association — NEVER deletes underlying Media or Proof!
    await tx.albumItem.delete({ where: { id: item.id } })

    if (album.coverMediaId === item.mediaId) {
      const nextFirst = await tx.albumItem.findFirst({
        where: { albumId },
        orderBy: [{ position: 'asc' }, { addedAt: 'desc' }],
        select: { mediaId: true }
      })
      await tx.album.update({
        where: { id: albumId },
        data: { coverMediaId: nextFirst?.mediaId ?? null }
      })
    }
  })
  return { removed: true, albumId, itemId }
}

async function uploadAndAddAlbumPhoto(userId, albumId, bytes, mime, caption = null) {
  const album = await prisma.album.findUnique({ where: { id: albumId } })
  if (!album) throw new ApiError(404, 'Album not found', 'ALBUM_NOT_FOUND')
  if (album.userId !== userId) throw new ApiError(403, 'Only the album owner can upload to this album', 'FORBIDDEN')

  const uploaded = await uploadSocialPhoto(userId, bytes, mime)
  return addAlbumItem(userId, albumId, { mediaId: uploaded.id, caption })
}

// =========================================================================
// C. MOMENTS (LOCKET-INSPIRED CLOSE-FRIEND SHARING; PERSISTED UNTIL DELETED)
// =========================================================================

function formatMoment(m, viewerId) {
  return {
    id: m.id,
    userId: m.userId,
    isOwner: m.userId === viewerId,
    mediaId: m.mediaId,
    caption: m.caption,
    visibility: m.visibility,
    imageUrl: `/api/v1/media/moments/${m.id}`,
    createdAt: m.createdAt.toISOString(),
    author: m.author
      ? {
        userId: m.author.id,
        username: m.author.username,
        displayName: m.author.profile?.displayName || m.author.username,
        avatarUrl: m.author.profile?.avatarUrl || null
      }
      : undefined
  }
}

async function createMoment(userId, { mediaId, caption = null, visibility = 'FRIENDS' }) {
  if (visibility !== 'PRIVATE' && visibility !== 'FRIENDS') {
    throw new ApiError(400, 'Moment visibility must be PRIVATE or FRIENDS', 'INVALID_VISIBILITY')
  }

  const moment = await prisma.$transaction(async (tx) => {
    await assertEligibleOwnedMediaTx(tx, userId, mediaId)
    const created = await tx.moment.create({
      data: {
        userId,
        mediaId,
        caption: caption ? caption.trim() : null,
        visibility
      },
      include: {
        author: { select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } }
      }
    })
    if (visibility === 'FRIENDS' && isOutboxV2Enabled()) {
      const frs = await tx.friendship.findMany({
        where: { status: 'ACCEPTED', OR: [{ requesterId: userId }, { receiverId: userId }] },
        select: { requesterId: true, receiverId: true }
      })
      const friendIds = frs.map((f) => (f.requesterId === userId ? f.receiverId : f.requesterId))
      if (friendIds.length > 0) {
        await outboxRepository.enqueueOutboxEvent(tx, {
          eventType: EVENT_TYPES.MOMENT_SHARED,
          actorId: userId,
          audienceUserIds: friendIds,
          resourceType: 'MOMENT',
          resourceId: created.id,
          idempotencyKey: `moment_shared:${created.id}`,
          payload: {
            momentId: created.id,
            authorId: userId,
            authorName: created.author?.profile?.displayName || created.author?.username
          }
        })
      }
    }
    return created
  })

  if (visibility === 'FRIENDS') {
    const friendUserIds = await getAcceptedFriendIds(userId)
    emitSafe(EVENT_TYPES.MOMENT_SHARED, {
      eventId: `moment_shared:${moment.id}`,
      momentId: moment.id,
      authorId: userId,
      authorName: moment.author?.profile?.displayName || moment.author?.username,
      caption: moment.caption,
      friendUserIds
    })
  }

  return formatMoment(moment, userId)
}

async function listOwnMoments(userId, query = {}) {
  const limit = clampLimit(query.limit, 30)
  const rows = await prisma.moment.findMany({
    where: { userId, deletedAt: null, media: { deletedAt: null, status: 'READY' } },
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: {
      author: { select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } }
    }
  })
  return rows.map((m) => formatMoment(m, userId))
}

async function listMomentsFeed(userId, query = {}) {
  const limit = clampLimit(query.limit, 24)
  const friendIds = await getAcceptedFriendIds(userId)
  const rows = await prisma.moment.findMany({
    where: {
      deletedAt: null,
      media: { deletedAt: null, status: 'READY' },
      OR: [
        { userId },
        ...(friendIds.length > 0 ? [{ userId: { in: friendIds }, visibility: 'FRIENDS' }] : [])
      ]
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: {
      author: { select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } }
    }
  })
  return rows.map((m) => formatMoment(m, userId))
}

async function listFriendMoments(viewerId, targetUserId, query = {}) {
  const { isOwner } = await assertFriendViewAllowed(viewerId, targetUserId)
  const limit = clampLimit(query.limit, 24)
  const rows = await prisma.moment.findMany({
    where: {
      userId: targetUserId,
      deletedAt: null,
      media: { deletedAt: null, status: 'READY' },
      ...(isOwner ? {} : { visibility: 'FRIENDS' })
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    include: {
      author: { select: { id: true, username: true, profile: { select: { displayName: true, avatarUrl: true } } } }
    }
  })
  return rows.map((m) => formatMoment(m, viewerId))
}

async function deleteMoment(userId, momentId) {
  const existing = await prisma.moment.findFirst({ where: { id: momentId, deletedAt: null } })
  if (!existing) throw new ApiError(404, 'Moment not found', 'MOMENT_NOT_FOUND')
  if (existing.userId !== userId) throw new ApiError(403, 'Only the author can delete this moment', 'FORBIDDEN')

  await prisma.moment.update({
    where: { id: momentId },
    data: { deletedAt: new Date() }
  })
  return { deleted: true, momentId }
}

// =========================================================================
// D. MEMORIES (REAL RETROSPECTIVE TIMELINE DERIVED FROM PERSISTED RECORDS)
// =========================================================================

async function getPersonalMemories(userId, query = {}) {
  const limit = clampLimit(query.limit, 40)

  const [executions, moments, posts, achievements, totalAlbums, totalProofs] = await Promise.all([
    prisma.questExecution.findMany({
      where: { userId, status: 'COMPLETED', completedAt: { not: null } },
      orderBy: { completedAt: 'desc' },
      take: limit,
      include: {
        quest: {
          select: {
            id: true,
            title: true,
            status: true,
            schedules: { where: { scheduleType: 'RECURRING' }, select: { id: true }, take: 1 }
          }
        },
        proofs: { where: { deletedAt: null }, take: 1, select: { mediaId: true } }
      }
    }),
    prisma.moment.findMany({
      where: { userId, deletedAt: null, media: { deletedAt: null, status: 'READY' } },
      orderBy: { createdAt: 'desc' },
      take: limit
    }),
    prisma.socialPost.findMany({
      where: { userId, deletedAt: null },
      orderBy: { createdAt: 'desc' },
      take: Math.min(limit, 20),
      include: { media: { orderBy: { position: 'asc' }, take: 1, select: { mediaId: true } } }
    }),
    prisma.userAchievement.findMany({
      where: { userId, unlockedAt: { not: null } },
      orderBy: { unlockedAt: 'desc' },
      take: 20,
      include: { achievement: { select: { id: true, name: true, description: true } } }
    }),
    prisma.album.count({ where: { userId } }),
    prisma.questProof.count({ where: { deletedAt: null, execution: { userId } } })
  ])

  const timeline = []

  for (const ex of executions) {
    const isHabit = (ex.quest?.schedules?.length ?? 0) > 0
    const mediaId = ex.proofs[0]?.mediaId ?? null
    timeline.push({
      id: `exec:${ex.id}`,
      kind: isHabit ? 'HABIT_COMPLETION' : 'TASK_COMPLETION',
      timestamp: (ex.completedAt || ex.createdAt).toISOString(),
      title: ex.quest?.title || 'Hoạt động đã hoàn thành',
      subtitle: isHabit ? 'Hoàn thành thói quen' : 'Hoàn thành nhiệm vụ',
      imageUrl: mediaId ? `/api/v1/media/${mediaId}` : null,
      route: `/work/tasks/${ex.questId}`,
      meta: {
        executionId: ex.id,
        questId: ex.questId,
        xpEarned: ex.xpEarned,
        coinEarned: ex.coinEarned
      }
    })
  }

  for (const m of moments) {
    timeline.push({
      id: `moment:${m.id}`,
      kind: 'MOMENT',
      timestamp: m.createdAt.toISOString(),
      title: m.caption || 'Khoảnh khắc đã lưu',
      subtitle: m.visibility === 'FRIENDS' ? 'Moment chia sẻ với bạn bè' : 'Moment riêng tư',
      imageUrl: `/api/v1/media/moments/${m.id}`,
      route: '/profile',
      meta: { momentId: m.id, mediaId: m.mediaId }
    })
  }

  for (const p of posts) {
    const firstMediaId = p.media[0]?.mediaId ?? null
    timeline.push({
      id: `post:${p.id}`,
      kind: 'SOCIAL_POST',
      timestamp: p.createdAt.toISOString(),
      title: p.caption || 'Bài viết chia sẻ hành trình',
      subtitle: 'Bài viết cá nhân',
      imageUrl: firstMediaId ? `/api/v1/posts/${p.id}/media/${firstMediaId}/content` : null,
      route: `/posts/${p.id}`,
      meta: { postId: p.id }
    })
  }

  for (const ua of achievements) {
    timeline.push({
      id: `ach:${ua.id}`,
      kind: 'ACHIEVEMENT',
      timestamp: ua.unlockedAt.toISOString(),
      title: ua.achievement?.name || 'Thành tựu mới',
      subtitle: ua.achievement?.description || 'Đã mở khóa huy hiệu',
      imageUrl: null,
      route: '/profile',
      meta: { achievementId: ua.achievementId }
    })
  }

  timeline.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())

  return {
    summary: {
      totalCompletedActivities: executions.length,
      totalProofs,
      totalMoments: moments.length,
      totalAlbums,
      totalAchievements: achievements.length
    },
    items: timeline.slice(0, limit)
  }
}

export const albumsService = {
  listPersonalMediaLibrary,
  listProofPhotoLibrary,
  createAlbum,
  listOwnAlbums,
  listFriendAlbums,
  getAlbumDetail,
  updateAlbum,
  deleteAlbum,
  addAlbumItem,
  removeAlbumItem,
  uploadAndAddAlbumPhoto,
  createMoment,
  listOwnMoments,
  listMomentsFeed,
  listFriendMoments,
  deleteMoment,
  getPersonalMemories
}
