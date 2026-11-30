import { socialRepository } from './socialRepository.js'
import { friendsRepository } from '../friends/friendsRepository.js'
import ApiError from '../../common/errors/ApiError.js'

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
  const pageNumber = Number(page)
  const limitNumber = Number(limit)
  const friendships = await friendsRepository.findFriends(userId)
  const friendIds = friendships.map((f) => (f.requesterId === userId ? f.receiverId : f.requesterId))

  const skip = (pageNumber - 1) * limitNumber
  const { posts, total } = await socialRepository.findFeedPosts(userId, friendIds, { skip, take: limitNumber })

  return {
    posts,
    pagination: {
      page: pageNumber,
      limit: limitNumber,
      total,
      totalPages: Math.ceil(total / limitNumber)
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
  const mediaIds = data.mediaIds ?? []
  const ownedMedia = await socialRepository.findOwnedActiveMediaByIds(userId, mediaIds)

  if (ownedMedia.length !== mediaIds.length) {
    throw new ApiError(403, 'Bài viết chỉ được đính kèm ảnh do bạn tải lên', 'POST_MEDIA_ACCESS_DENIED')
  }

  return await socialRepository.createPost(userId, { ...data, mediaIds })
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
    return { reacted: false, reactionType, message: 'Reaction removed' }
  }

  const reaction = await socialRepository.createReaction(postId, userId, reactionType)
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
  }

  return { success: true, message: 'Reaction removed successfully' }
}

// Lấy danh sách bình luận
const getComments = async (userId, postId, { page = 1, limit = 20 }) => {
  const pageNumber = Number(page)
  const limitNumber = Number(limit)
  const post = await socialRepository.findPostById(postId)
  if (!post) {
    throw new ApiError(404, 'Post not found', 'POST_NOT_FOUND')
  }

  await ensureCanViewPost(userId, post)

  const skip = (pageNumber - 1) * limitNumber
  const { comments, total } = await socialRepository.findComments(postId, { skip, take: limitNumber })

  return {
    comments,
    pagination: {
      page: pageNumber,
      limit: limitNumber,
      total,
      totalPages: Math.ceil(total / limitNumber)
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
  return await socialRepository.createComment(postId, userId, content)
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
  return { success: true, message: 'Comment deleted successfully' }
}

export const socialService = {
  getFeed,
  getPostById,
  createPost,
  updatePost,
  deletePost,
  toggleReaction,
  removeReaction,
  getComments,
  addComment,
  deleteComment
}
