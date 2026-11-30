import { friendsRepository } from './friendsRepository.js'
import ApiError from '../../common/errors/ApiError.js'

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
  return friendships.map((friendship) => ({
    friendshipId: friendship.id,
    blockedUserId: friendship.receiver.id,
    username: friendship.receiver.username,
    profile: friendship.receiver.profile,
    level: friendship.receiver.gamification?.level || 1,
    blockedAt: friendship.blockedAt
  }))
}

// Tìm kiếm người dùng
const searchFriends = async (queryText, currentUserId) => {
  return await friendsRepository.searchUsers(queryText, currentUserId)
}

// Lấy danh sách lời mời kết bạn
const getFriendRequests = async (userId, type) => {
  return await friendsRepository.findFriendRequests(userId, type)
}

// Gửi lời mời kết bạn
const sendFriendRequest = async (requesterId, receiverId) => {
  if (requesterId === receiverId) {
    throw new ApiError(400, 'Cannot send friend request to yourself', 'SELF_REQUEST_NOT_ALLOWED')
  }

  const receiver = await friendsRepository.findActiveUserById(receiverId)
  if (!receiver) {
    throw new ApiError(404, 'User not found', 'USER_NOT_FOUND')
  }

  const existing = await friendsRepository.findRelationshipBetween(requesterId, receiverId)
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
    return await friendsRepository.updateFriendship(existing.id, {
      requesterId,
      receiverId,
      status: 'PENDING',
      createdAt: new Date(),
      acceptedAt: null,
      blockedAt: null
    })
  }

  return await friendsRepository.createFriendship(requesterId, receiverId)
}

// Chấp nhận lời mời kết bạn
const acceptFriendRequest = async (userId, requestId) => {
  const request = await friendsRepository.findFriendshipById(requestId)
  if (!request || request.receiverId !== userId || request.status !== 'PENDING') {
    throw new ApiError(404, 'Friend request not found or already processed', 'REQUEST_NOT_FOUND')
  }

  return await friendsRepository.updateFriendship(requestId, {
    status: 'ACCEPTED',
    acceptedAt: new Date()
  })
}

// Từ chối lời mời kết bạn
const rejectFriendRequest = async (userId, requestId) => {
  const request = await friendsRepository.findFriendshipById(requestId)
  if (!request || request.receiverId !== userId || request.status !== 'PENDING') {
    throw new ApiError(404, 'Friend request not found or already processed', 'REQUEST_NOT_FOUND')
  }

  return await friendsRepository.updateFriendship(requestId, {
    status: 'DECLINED'
  })
}

// Hủy lời mời PENDING do chính tài khoản gửi
const cancelFriendRequest = async (userId, requestId) => {
  const request = await friendsRepository.findFriendshipById(requestId)
  if (!request || request.requesterId !== userId || request.status !== 'PENDING') {
    throw new ApiError(404, 'Outgoing friend request not found', 'REQUEST_NOT_FOUND')
  }

  await friendsRepository.deleteFriendship(requestId)
  return { id: requestId, status: 'CANCELLED' }
}

// Hủy quan hệ bạn bè
const removeFriend = async (userId, friendId) => {
  const existing = await friendsRepository.findRelationshipBetween(userId, friendId)
  if (!existing || existing.status !== 'ACCEPTED') {
    throw new ApiError(404, 'Friendship not found', 'FRIENDSHIP_NOT_FOUND')
  }

  await friendsRepository.deleteFriendship(existing.id)
  return { success: true, message: 'Friend removed successfully' }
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

  const existing = await friendsRepository.findRelationshipBetween(userId, targetUserId)
  if (existing) {
    if (existing.status === 'BLOCKED' && existing.requesterId !== userId) {
      throw new ApiError(403, 'This user has blocked you', 'BLOCKED_RELATIONSHIP')
    }
    return await friendsRepository.updateFriendship(existing.id, {
      requesterId: userId,
      receiverId: targetUserId,
      status: 'BLOCKED',
      acceptedAt: null,
      blockedAt: new Date()
    })
  }

  return await friendsRepository.createFriendship(userId, targetUserId, 'BLOCKED')
}

// Bỏ chặn nhưng không tự khôi phục quan hệ bạn bè
const unblockUser = async (userId, targetUserId) => {
  const existing = await friendsRepository.findRelationshipBetween(userId, targetUserId)
  if (!existing || existing.status !== 'BLOCKED' || existing.requesterId !== userId) {
    throw new ApiError(404, 'Blocked user not found', 'BLOCKED_USER_NOT_FOUND')
  }

  return await friendsRepository.updateFriendship(existing.id, {
    status: 'DECLINED',
    blockedAt: null,
    acceptedAt: null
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

  return await friendsRepository.createPoke(senderId, receiverId)
}

export const friendsService = {
  getFriends,
  getBlockedUsers,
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
