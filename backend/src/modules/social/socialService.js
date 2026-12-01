import { socialRepository } from './socialRepository.js'
import { friendsRepository } from '../friends/friendsRepository.js'
import { adminService } from '../admin/adminService.js'
import { messagesService } from '../messages/messagesService.js'
import {
  DEFAULT_BASE_COIN,
  DEFAULT_BASE_XP,
  calculateSocialBonusTarget
} from '../gamification/rewardFormula.js'
import { notificationsService } from '../notifications/notificationsService.js'
import { emitToUser } from '../../realtime/socketServer.js'
import prisma from '../../config/database.js'
import ApiError from '../../common/errors/ApiError.js'
import { eventBus } from '../../common/events/eventBus.js'
import { EVENT_TYPES } from '../../common/events/eventTypes.js'

const notifyFriendsNewPost = async (userId, post) => {
  if (!post) return
  try {
    emitToUser(userId, 'social:post_new', { postId: post.id, userId })
    if (post.visibility === 'PRIVATE') return
    const friendships = await friendsRepository.findFriends(userId)
    const friendIds = friendships.map((f) => (f.requesterId === userId ? f.receiverId : f.requesterId))
    for (const fid of friendIds) {
      emitToUser(fid, 'social:post_new', { postId: post.id, userId })
    }
  } catch { /* ignore */ }
}

const notifyPostUpdated = async (actorId, post) => {
  if (!post?.id) return
  try {
    const targets = new Set([actorId, post.userId])
    if (post.visibility !== 'PRIVATE' && post.userId) {
      const friendships = await friendsRepository.findFriends(post.userId)
      for (const f of friendships) {
        targets.add(f.requesterId === post.userId ? f.receiverId : f.requesterId)
      }
    }
    for (const uid of targets) {
      if (uid) emitToUser(uid, 'social:post_updated', { postId: post.id })
    }
  } catch { /* ignore */ }
}

const applySocialEngagementBonus = async (post, actorId) => {
  if (!post || post.sourceType !== 'QUEST_PROOF' || !post.sourceId || post.userId === actorId) {
    return null
  }

  try {
    const bonusResult = await prisma.$transaction(async (tx) => {
      const proof = await tx.questProof.findUnique({
        where: { id: post.sourceId },
        include: {
          execution: {
            include: {
              quest: { select: { xpReward: true, coinReward: true, title: true, goalId: true } }
            }
          }
        }
      })

      const baseXp = proof?.execution?.quest?.xpReward || DEFAULT_BASE_XP
      const baseCoin = proof?.execution?.quest?.coinReward || DEFAULT_BASE_COIN
      const isJourneyQuest = Boolean(proof?.execution?.quest?.goalId)

      const [distinctReactors, otherComments] = await Promise.all([
        tx.postReaction.findMany({
          where: { postId: post.id, userId: { not: post.userId } },
          distinct: ['userId'],
          select: { userId: true }
        }),
        tx.postComment.count({
          where: { postId: post.id, deletedAt: null, userId: { not: post.userId } }
        })
      ])

      const { targetXp, targetCoin, cappedSocialPct } = calculateSocialBonusTarget({
        baseXp,
        baseCoin,
        otherLikes: distinctReactors.length,
        otherComments,
        isJourneyQuest
      })

      const [xpAgg, coinAgg] = await Promise.all([
        tx.xpTransaction.aggregate({
          where: { userId: post.userId, sourceType: 'SOCIAL_ENGAGEMENT_BONUS', sourceId: post.id },
          _sum: { amount: true }
        }),
        tx.coinTransaction.aggregate({
          where: { userId: post.userId, sourceType: 'SOCIAL_ENGAGEMENT_BONUS', sourceId: post.id },
          _sum: { amount: true }
        })
      ])

      const alreadyXp = Number(xpAgg._sum.amount || 0)
      const alreadyCoin = Number(coinAgg._sum.amount || 0)
      const deltaXp = Math.max(0, targetXp - alreadyXp)
      const deltaCoin = Math.max(0, targetCoin - alreadyCoin)

      if (deltaXp === 0 && deltaCoin === 0) return null

      const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`
      if (deltaXp > 0) {
        await tx.xpTransaction.create({
          data: {
            userId: post.userId,
            amount: deltaXp,
            sourceType: 'SOCIAL_ENGAGEMENT_BONUS',
            sourceId: post.id,
            idempotencyKey: `social_xp_${post.id}_${suffix}`,
            description: `Thưởng tương tác Social (${Math.round(cappedSocialPct * 1000) / 10}%)`
          }
        })
      }
      if (deltaCoin > 0) {
        await tx.coinTransaction.create({
          data: {
            userId: post.userId,
            amount: BigInt(deltaCoin),
            transactionType: 'EARNED',
            sourceType: 'SOCIAL_ENGAGEMENT_BONUS',
            sourceId: post.id,
            idempotencyKey: `social_coin_${post.id}_${suffix}`,
            description: `Thưởng tương tác Social (${Math.round(cappedSocialPct * 1000) / 10}%)`
          }
        })
      }

      const upserted = await tx.userGamification.upsert({
        where: { userId: post.userId },
        create: {
          userId: post.userId,
          totalXp: BigInt(deltaXp),
          level: Math.floor(deltaXp / 100) + 1,
          coinBalance: BigInt(deltaCoin)
        },
        update: {
          totalXp: { increment: BigInt(deltaXp) },
          coinBalance: { increment: BigInt(deltaCoin) }
        }
      })

      const expectedLevel = Math.floor(Number(upserted.totalXp) / 100) + 1
      const finalGamification =
        upserted.level !== expectedLevel
          ? await tx.userGamification.update({
            where: { userId: post.userId },
            data: { level: expectedLevel }
          })
          : upserted

      return {
        deltaXp,
        deltaCoin,
        totalXp: Number(finalGamification.totalXp),
        level: finalGamification.level,
        coinBalance: Number(finalGamification.coinBalance)
      }
    })

    if (bonusResult) {
      emitToUser(post.userId, 'gamification:updated', {
        totalXp: bonusResult.totalXp,
        level: bonusResult.level,
        coinBalance: bonusResult.coinBalance,
        socialBonus: {
          postId: post.id,
          xp: bonusResult.deltaXp,
          coin: bonusResult.deltaCoin
        }
      })
      void notificationsService.notifyUser(post.userId, {
        type: 'SOCIAL_BONUS',
        title: `Ảnh minh chứng nhận +${bonusResult.deltaXp} XP, +${bonusResult.deltaCoin} Coin`,
        body: `Ảnh minh chứng của bạn vừa nhận +${bonusResult.deltaXp} XP, +${bonusResult.deltaCoin} Coin từ tương tác Social!`,
        data: { postId: post.id }
      })
    }
    return bonusResult
  } catch {
    return null
  }
}

// Kiểm tra quyền xem bài viết
const ensureCanViewPost = async (userId, post) => {
  if (post.userId === userId || post.visibility === 'PUBLIC') {
    return true
  }

  if (post.visibility === 'PRIVATE') {
    throw new ApiError(403, 'This post is private', 'POST_PRIVATE')
  }

  // visibility === 'FRIENDS'
  const friendship = await friendsRepository.findRelationshipBetween(userId, post.userId)
  if (!friendship || friendship.status !== 'ACCEPTED') {
    throw new ApiError(403, 'This post is only visible to friends', 'POST_FRIENDS_ONLY')
  }

  return true
}

// Lấy danh sách bài viết trên bảng tin (feed)
const getFeed = async (userId, { page = 1, limit = 20 }) => {
  const pageNum = Math.max(1, Number(page) || 1)
  const limitNum = Math.min(50, Math.max(1, Number(limit) || 20))
  const friendships = await friendsRepository.findFriends(userId)
  const friendIds = friendships.map((f) => (f.requesterId === userId ? f.receiverId : f.requesterId))

  const skip = (pageNum - 1) * limitNum
  const { posts, total } = await socialRepository.findFeedPosts(userId, friendIds, {
    skip,
    take: limitNum
  })

  return {
    posts,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum)
    }
  }
}

// Xem chi tiết một bài viết
const getPostById = async (userId, postId) => {
  const post = await socialRepository.findPostById(postId)
  if (!post) {
    throw new ApiError(404, 'Post not found', 'POST_NOT_FOUND')
  }

  await ensureCanViewPost(userId, post)
  return post
}

// Tạo bài viết mới
const createPost = async (userId, data) => {
  const created = await socialRepository.createPost(userId, data)
  void notifyFriendsNewPost(userId, created)
  return created
}

// Cập nhật bài viết
const updatePost = async (userId, postId, data) => {
  const post = await socialRepository.findPostById(postId)
  if (!post) {
    throw new ApiError(404, 'Post not found', 'POST_NOT_FOUND')
  }

  if (post.userId !== userId) {
    throw new ApiError(403, 'You can only update your own posts', 'NOT_POST_OWNER')
  }

  return await socialRepository.updatePost(postId, data)
}

// Xóa bài viết (soft delete)
const deletePost = async (userId, postId) => {
  const post = await socialRepository.findPostById(postId)
  if (!post) {
    throw new ApiError(404, 'Post not found', 'POST_NOT_FOUND')
  }

  if (post.userId !== userId) {
    throw new ApiError(403, 'You can only delete your own posts', 'NOT_POST_OWNER')
  }

  await socialRepository.softDeletePost(postId)
  return { success: true, message: 'Post deleted successfully' }
}

// Thả cảm xúc vào bài viết (toggle)
const toggleReaction = async (userId, postId, reactionType) => {
  const post = await socialRepository.findPostById(postId)
  if (!post) {
    throw new ApiError(404, 'Post not found', 'POST_NOT_FOUND')
  }

  await ensureCanViewPost(userId, post)

  const existing = await socialRepository.findReaction(postId, userId, reactionType)
  if (existing) {
    await socialRepository.deleteReaction(existing.id)
    void notifyPostUpdated(userId, post)
    return { reacted: false, reactionType, message: 'Reaction removed' }
  }

  const reaction = await socialRepository.createReaction(postId, userId, reactionType)
  try {
    eventBus.emit(EVENT_TYPES.POST_REACTED, {
      postId,
      postOwnerId: post.userId,
      actorId: userId,
      reactionType
    })
  } catch { /* ignore */ }
  void notifyPostUpdated(userId, post)
  await applySocialEngagementBonus(post, userId)
  return { reacted: true, reaction, message: 'Reaction added' }
}

// Xóa cảm xúc
const removeReaction = async (userId, postId, reactionType) => {
  const post = await socialRepository.findPostById(postId)
  if (!post) {
    throw new ApiError(404, 'Post not found', 'POST_NOT_FOUND')
  }

  const existing = await socialRepository.findReaction(postId, userId, reactionType)
  if (existing) {
    await socialRepository.deleteReaction(existing.id)
    void notifyPostUpdated(userId, post)
  }

  return { success: true, message: 'Reaction removed successfully' }
}

// Lấy danh sách bình luận
const getComments = async (userId, postId, { page = 1, limit = 20 }) => {
  const post = await socialRepository.findPostById(postId)
  if (!post) {
    throw new ApiError(404, 'Post not found', 'POST_NOT_FOUND')
  }

  await ensureCanViewPost(userId, post)

  const pageNum = Math.max(1, Number(page) || 1)
  const limitNum = Math.min(50, Math.max(1, Number(limit) || 20))
  const skip = (pageNum - 1) * limitNum
  const { comments, total } = await socialRepository.findComments(postId, {
    skip,
    take: limitNum
  })

  return {
    comments,
    pagination: {
      page: pageNum,
      limit: limitNum,
      total,
      totalPages: Math.ceil(total / limitNum)
    }
  }
}

// Thêm bình luận
const addComment = async (userId, postId, content) => {
  const post = await socialRepository.findPostById(postId)
  if (!post) {
    throw new ApiError(404, 'Post not found', 'POST_NOT_FOUND')
  }

  await ensureCanViewPost(userId, post)
  const comment = await socialRepository.createComment(postId, userId, content)
  try {
    eventBus.emit(EVENT_TYPES.POST_COMMENTED, {
      postId,
      postOwnerId: post.userId,
      actorId: userId,
      commentId: comment.id
    })
  } catch { /* ignore */ }
  void notifyPostUpdated(userId, post)
  await applySocialEngagementBonus(post, userId)
  return comment
}

// Xóa bình luận
const deleteComment = async (userId, commentId) => {
  const comment = await socialRepository.findCommentById(commentId)
  if (!comment) {
    throw new ApiError(404, 'Comment not found', 'COMMENT_NOT_FOUND')
  }

  if (comment.userId !== userId && comment.post.userId !== userId) {
    throw new ApiError(403, 'You do not have permission to delete this comment', 'FORBIDDEN')
  }

  await socialRepository.softDeleteComment(commentId)
  void notifyPostUpdated(userId, comment.post)
  return { success: true, message: 'Comment deleted successfully' }
}

// Tạo hoặc đồng bộ SocialPost từ QuestProof (trong transaction)
const createOrSyncPostFromProof = async (userId, proof, { visibility = 'FRIENDS', caption = null }, tx) => {
  const existing = await socialRepository.findPostBySource('QUEST_PROOF', proof.id, tx)
  if (existing) {
    return await socialRepository.updatePost(
      existing.id,
      {
        visibility,
        ...(caption ? { caption } : {})
      },
      tx
    )
  }

  const created = await socialRepository.createPost(
    userId,
    {
      postType: 'QUEST_PROOF',
      visibility,
      sourceType: 'QUEST_PROOF',
      sourceId: proof.id,
      caption
    },
    tx
  )
  void notifyFriendsNewPost(userId, created)
  return created
}

// Chuyển tiếp bài viết sang một cuộc hội thoại (nhóm hoặc 1-1)
const forwardPost = async (userId, postId, { conversationId, message }) => {
  const post = await socialRepository.findPostById(postId)
  if (!post) {
    throw new ApiError(404, 'Post not found', 'POST_NOT_FOUND')
  }

  await ensureCanViewPost(userId, post)

  const authorName = post.user?.profile?.displayName || post.user?.username || 'LifeQuest User'
  const mediaUrls = Array.isArray(post.mediaUrls) && post.mediaUrls.length > 0
    ? post.mediaUrls
    : post.mediaUrl || post.media?.url
      ? [post.mediaUrl || post.media.url]
      : []
  const mediaIds = Array.isArray(post.mediaIds) && post.mediaIds.length > 0
    ? post.mediaIds
    : post.media?.id
      ? [post.media.id]
      : []
  const contentText = message && message.trim() ? message.trim() : post.caption || 'Đã chia sẻ một bài viết'

  return await messagesService.sendMessage(userId, conversationId, {
    type: 'PROOF_SHARE',
    content: contentText,
    mediaIds,
    metadata: {
      postId: post.id,
      mediaUrl: mediaUrls[0] ?? null,
      mediaUrls,
      caption: post.caption || null,
      authorName,
      imageShape: post.imageShape ?? 'RECTANGLE'
    }
  })
}

// Báo cáo bài viết vi phạm / ảnh gian lận
const reportPost = async (userId, postId, { reason, description }) => {
  const post = await socialRepository.findPostById(postId)
  if (!post) {
    throw new ApiError(404, 'Post not found', 'POST_NOT_FOUND')
  }

  if (post.userId === userId) {
    throw new ApiError(400, 'You cannot report your own post', 'CANNOT_REPORT_OWN_POST')
  }

  return await adminService.createReport(userId, {
    targetType: 'POST',
    targetId: postId,
    reason,
    description
  })
}

export const socialService = {
  getFeed,
  getPostById,
  createPost,
  createOrSyncPostFromProof,
  updatePost,
  deletePost,
  toggleReaction,
  removeReaction,
  getComments,
  addComment,
  deleteComment,
  forwardPost,
  reportPost
}
