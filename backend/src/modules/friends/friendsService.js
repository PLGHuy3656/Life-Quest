import { friendsRepository } from './friendsRepository.js'
import { rewardsService } from '../rewards/rewardsService.js'
import { socialRepository } from '../social/socialRepository.js'
import ApiError from '../../common/errors/ApiError.js'
import { eventBus } from '../../common/events/eventBus.js'
import { EVENT_TYPES } from '../../common/events/eventTypes.js'
import { outboxRepository } from '../outbox/outboxRepository.js'
import { isOutboxV2Enabled } from '../outbox/outboxContract.js'

// Lấy danh sách bạn bè chính thức
const getFriends = async (userId) => {
  const friendships = await friendsRepository.findFriends(userId)

  return friendships.map((f) => {
    const friend = f.requesterId === userId ? f.receiver : f.requester
    return {
      friendshipId: f.id,
      friendId: friend.id,
      username: friend.username,
      profile: friend.profile,
      level: friend.gamification?.level || 1,
      totalXp: friend.gamification?.totalXp ? Number(friend.gamification.totalXp) : 0,
      since: f.acceptedAt
    }
  })
}

// Lấy danh sách người dùng mà tài khoản hiện tại đã chặn
const getBlockedUsers = async (userId) => {
  const friendships = await friendsRepository.findBlockedUsers(userId)
  return friendships.map(({ id, receiver, blockedAt }) => ({
    friendshipId: id,
    blockedUserId: receiver.id,
    username: receiver.username,
    profile: receiver.profile,
    level: receiver.gamification?.level ?? 1,
    blockedAt
  }))
}

const searchFriends = async (queryText, currentUserId) => {
  return await friendsRepository.searchUsers(queryText, currentUserId)
}

// Xem hồ sơ bạn bè / người dùng theo phân quyền SRS
const getFriendProfile = async (viewerId, targetUserId) => {
  const user = await friendsRepository.findUserProfileSummary(targetUserId)
  if (!user) {
    throw new ApiError(404, 'User not found', 'USER_NOT_FOUND')
  }

  const isSelf = viewerId === targetUserId
  let relationshipStatus = isSelf ? 'SELF' : 'NONE'
  let friendshipId = null
  let since = null

  if (!isSelf) {
    const rel = await friendsRepository.findRelationshipBetween(viewerId, targetUserId)
    if (rel?.status === 'BLOCKED') {
      throw new ApiError(403, 'You cannot view this profile', 'BLOCKED_RELATIONSHIP')
    }
    if (rel) {
      friendshipId = rel.id
      if (rel.status === 'ACCEPTED') {
        relationshipStatus = 'ACCEPTED'
        since = rel.acceptedAt
      } else if (rel.status === 'PENDING') {
        relationshipStatus = rel.requesterId === viewerId ? 'PENDING_OUTGOING' : 'PENDING_INCOMING'
      } else if (rel.status === 'DECLINED') {
        relationshipStatus = 'NONE'
      }
    }
  }

  const privacyMode = user.settings?.privacyMode ?? 'FRIENDS'
  const isFriend = relationshipStatus === 'ACCEPTED'
  const canViewDetails = isSelf || privacyMode === 'PUBLIC' || (privacyMode === 'FRIENDS' && isFriend)
  const allowedVisibilities = isSelf
    ? ['PUBLIC', 'FRIENDS', 'PRIVATE']
    : isFriend
      ? (privacyMode === 'PRIVATE' ? [] : ['PUBLIC', 'FRIENDS'])
      : (privacyMode === 'PUBLIC' ? ['PUBLIC'] : [])

  const posts = allowedVisibilities.length > 0
    ? await socialRepository.findPostsByAuthor(targetUserId, allowedVisibilities, viewerId, { take: 20 })
    : []

  return {
    id: user.id,
    username: user.username,
    joinedAt: user.createdAt,
    relationshipStatus,
    friendshipId,
    since,
    privacyMode,
    canViewPosts: canViewDetails,
    profile: {
      displayName: user.profile?.displayName ?? user.username,
      bio: canViewDetails ? (user.profile?.bio ?? null) : null,
      title: user.profile?.title ?? null,
      avatarUrl: canViewDetails ? (user.profile?.avatarUrl ?? null) : null
    },
    stats: {
      level: canViewDetails ? (user.gamification?.level ?? 1) : null,
      friendCount: canViewDetails ? user.friendCount : null,
      postCount: posts.length
    },
    equippedCosmetics: canViewDetails ? await rewardsService.getEquippedCosmeticsForUser(targetUserId) : { items: [], bySlot: {} },
    posts: posts.map((post) => ({
      ...post,
      isSavedByMe: Boolean(post.savedBy?.length),
      media: post.media?.map((pm) => ({
        id: pm.id,
        postId: pm.postId,
        mediaId: pm.mediaId,
        position: pm.position,
        createdAt: pm.createdAt,
        contentUrl: `/api/v1/posts/${post.id}/media/${pm.mediaId}/content`,
        media: pm.media
          ? {
            id: pm.media.id,
            mimeType: pm.media.mimeType,
            sizeBytes: String(pm.media.sizeBytes),
            width: pm.media.width,
            height: pm.media.height
          }
          : null
      })) ?? []
    }))
  }
}

// Lấy danh sách lời mời kết bạn
const getFriendRequests = async (userId, type) => {
  return await friendsRepository.findFriendRequests(userId, type)
}

// Gửi lời mời kết bạn (khóa cặp userId chống race condition khi gửi song song 2 chiều)
const sendFriendRequest = async (requesterId, receiverId) => {
  if (requesterId === receiverId) {
    throw new ApiError(400, 'Cannot send friend request to yourself', 'SELF_REQUEST_NOT_ALLOWED')
  }

  const receiver = await friendsRepository.findActiveUserById(receiverId)
  if (!receiver) {
    throw new ApiError(404, 'User not found', 'USER_NOT_FOUND')
  }

  const record = await friendsRepository.withPairLock(requesterId, receiverId, async (tx) => {
    const existing = await friendsRepository.findRelationshipBetween(requesterId, receiverId, tx)
    if (existing) {
      if (existing.status === 'ACCEPTED') {
        throw new ApiError(400, 'You are already friends with this user', 'ALREADY_FRIENDS')
      }
      if (existing.status === 'PENDING') {
        throw new ApiError(400, 'A pending friend request already exists', 'REQUEST_ALREADY_PENDING')
      }
      if (existing.status === 'BLOCKED') {
        throw new ApiError(403, 'Cannot interact with this user', 'BLOCKED_RELATIONSHIP')
      }

      // Nếu trước đó là DECLINED, cho phép gửi lại lời mời
      const updated = await friendsRepository.updateFriendship(
        existing.id,
        {
          requesterId,
          receiverId,
          status: 'PENDING',
          createdAt: new Date(),
          acceptedAt: null,
          blockedAt: null
        },
        tx
      )
      if (isOutboxV2Enabled()) {
        await outboxRepository.enqueueOutboxEvent(tx, {
          eventType: EVENT_TYPES.FRIEND_REQUEST_SENT,
          actorId: requesterId,
          audienceUserIds: [receiverId],
          resourceType: 'FRIENDSHIP',
          resourceId: updated.id,
          idempotencyKey: `friend_req:${updated.id}:${updated.createdAt.getTime()}`,
          payload: { requesterId, friendshipId: updated.id }
        })
      }
      return updated
    }

    const created = await friendsRepository.createFriendship(requesterId, receiverId, tx)
    if (isOutboxV2Enabled()) {
      await outboxRepository.enqueueOutboxEvent(tx, {
        eventType: EVENT_TYPES.FRIEND_REQUEST_SENT,
        actorId: requesterId,
        audienceUserIds: [receiverId],
        resourceType: 'FRIENDSHIP',
        resourceId: created.id,
        idempotencyKey: `friend_req:${created.id}:${created.createdAt.getTime()}`,
        payload: { requesterId, friendshipId: created.id }
      })
    }
    return created
  })

  try {
    eventBus.emit(EVENT_TYPES.FRIEND_REQUEST_SENT, {
      requesterId,
      receiverId,
      friendshipId: record.id
    })
  } catch { /* ignore */ }
  return record
}

// Chấp nhận lời mời kết bạn
const acceptFriendRequest = async (userId, requestId) => {
  const request = await friendsRepository.findFriendshipById(requestId)
  if (!request || request.receiverId !== userId || request.status !== 'PENDING') {
    throw new ApiError(404, 'Friend request not found or already processed', 'REQUEST_NOT_FOUND')
  }

  const updated = await transitionPendingRequest(userId, requestId, {
    status: 'ACCEPTED',
    acceptedAt: new Date()
  })
  if (isOutboxV2Enabled()) {
    await outboxRepository.enqueueOutboxEvent(null, {
      eventType: EVENT_TYPES.FRIEND_REQUEST_ACCEPTED,
      actorId: userId,
      audienceUserIds: [request.requesterId],
      resourceType: 'FRIENDSHIP',
      resourceId: updated.id,
      idempotencyKey: `friend_acc:${updated.id}:${updated.acceptedAt?.getTime() || Date.now()}`,
      payload: { accepterId: userId, friendshipId: updated.id }
    })
  }
  try {
    eventBus.emit(EVENT_TYPES.FRIEND_REQUEST_ACCEPTED, {
      requesterId: request.requesterId,
      receiverId: userId,
      friendshipId: updated.id
    })
  } catch { /* ignore */ }
  return updated
}

// Từ chối lời mời kết bạn
const rejectFriendRequest = async (userId, requestId) => {
  const request = await friendsRepository.findFriendshipById(requestId)
  if (!request || request.receiverId !== userId || request.status !== 'PENDING') {
    throw new ApiError(404, 'Friend request not found or already processed', 'REQUEST_NOT_FOUND')
  }

  return await transitionPendingRequest(userId, requestId, { status: 'DECLINED' })
}

const transitionPendingRequest = async (receiverId, requestId, data) => {
  try {
    return await friendsRepository.updateFriendship(requestId, data, undefined, {
      receiverId,
      status: 'PENDING'
    })
  } catch (error) {
    if (error.code !== 'P2025') throw error
    throw new ApiError(404, 'Friend request not found or already processed', 'REQUEST_NOT_FOUND')
  }
}

// Hủy lời mời PENDING do chính tài khoản gửi
const cancelFriendRequest = async (userId, requestId) => {
  const request = await friendsRepository.findFriendshipById(requestId)
  if (!request || request.requesterId !== userId || request.status !== 'PENDING') {
    throw new ApiError(404, 'Outgoing friend request not found', 'REQUEST_NOT_FOUND')
  }
  return await friendsRepository.withPairLock(userId, request.receiverId, async (tx) => {
    const { count } = await friendsRepository.deletePendingOutgoingRequest(requestId, userId, tx)
    if (count === 0) {
      throw new ApiError(404, 'Outgoing friend request not found', 'REQUEST_NOT_FOUND')
    }
    return { id: requestId, status: 'CANCELLED' }
  })
}

// Hủy quan hệ bạn bè
const removeFriend = async (userId, friendId) => {
  return friendsRepository.withPairLock(userId, friendId, async (tx) => {
    const existing = await friendsRepository.findRelationshipBetween(userId, friendId, tx)
    if (!existing || existing.status !== 'ACCEPTED') {
      throw new ApiError(404, 'Friendship not found', 'FRIENDSHIP_NOT_FOUND')
    }
    await friendsRepository.deleteFriendship(existing.id, tx)
    return { success: true, message: 'Friend removed successfully' }
  })
}

// Chặn người dùng
const blockUser = async (userId, targetUserId) => {
  if (userId === targetUserId) {
    throw new ApiError(400, 'Cannot block yourself', 'CANNOT_BLOCK_SELF')
  }

  const targetUser = await friendsRepository.findActiveUserById(targetUserId)
  if (!targetUser) {
    throw new ApiError(404, 'User not found', 'USER_NOT_FOUND')
  }

  return await friendsRepository.withPairLock(userId, targetUserId, async (tx) => {
    const existing = await friendsRepository.findRelationshipBetween(userId, targetUserId, tx)
    if (!existing) {
      return await friendsRepository.createBlockedFriendship(userId, targetUserId, tx)
    }
    if (existing.status === 'BLOCKED' && existing.requesterId !== userId) {
      throw new ApiError(403, 'This user has blocked you', 'BLOCKED_RELATIONSHIP')
    }
    return await friendsRepository.updateFriendship(existing.id, {
      requesterId: userId,
      receiverId: targetUserId,
      status: 'BLOCKED',
      acceptedAt: null,
      blockedAt: new Date()
    }, tx)
  })
}

// Bỏ chặn nhưng không tự khôi phục quan hệ bạn bè
const unblockUser = async (userId, targetUserId) => {
  return await friendsRepository.withPairLock(userId, targetUserId, async (tx) => {
    const existing = await friendsRepository.findRelationshipBetween(userId, targetUserId, tx)
    if (!existing || existing.status !== 'BLOCKED' || existing.requesterId !== userId) {
      throw new ApiError(404, 'Blocked user not found', 'BLOCKED_USER_NOT_FOUND')
    }
    return await friendsRepository.updateFriendship(existing.id, {
      status: 'DECLINED',
      blockedAt: null,
      acceptedAt: null
    }, tx)
  })
}

// Gửi Poke thúc đẩy bạn bè
const sendPoke = async (senderId, receiverId) => {
  if (senderId === receiverId) {
    throw new ApiError(400, 'Cannot poke yourself', 'CANNOT_POKE_SELF')
  }

  const receiver = await friendsRepository.findActiveUserById(receiverId)
  if (!receiver) {
    throw new ApiError(404, 'User not found', 'USER_NOT_FOUND')
  }

  // Phải là bạn bè mới được Poke
  const friendship = await friendsRepository.findRelationshipBetween(senderId, receiverId)
  if (!friendship || friendship.status !== 'ACCEPTED') {
    throw new ApiError(403, 'You can only poke your accepted friends', 'NOT_FRIENDS')
  }

  // Kiểm tra Cooldown 1 giờ giữa 2 lần Poke
  const lastPoke = await friendsRepository.findLastPoke(senderId, receiverId)
  if (lastPoke) {
    const elapsedMinutes = (Date.now() - new Date(lastPoke.createdAt).getTime()) / (1000 * 60)
    if (elapsedMinutes < 60) {
      throw new ApiError(
        429,
        `Poke cooldown in effect. Please wait ${Math.ceil(60 - elapsedMinutes)} more minutes`,
        'POKE_COOLDOWN'
      )
    }
  }

  const poke = await friendsRepository.createPoke(senderId, receiverId)
  try {
    eventBus.emit(EVENT_TYPES.POKE_SENT, {
      senderId,
      receiverId,
      pokeId: poke.id
    })
  } catch { /* ignore */ }
  return poke
}

export const friendsService = {
  getFriends,
  getBlockedUsers,
  getFriendProfile,
  searchFriends,
  getFriendRequests,
  sendFriendRequest,
  acceptFriendRequest,
  rejectFriendRequest,
  cancelFriendRequest,
  removeFriend,
  blockUser,
  unblockUser,
  sendPoke
}
