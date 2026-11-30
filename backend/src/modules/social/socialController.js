import { StatusCodes } from 'http-status-codes'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { socialService } from './socialService.js'

const uploadRoot = fileURLToPath(new URL('../../../uploads/', import.meta.url))

const serializePost = (post) => ({
  ...post,
  media: post.media?.map((postMedia) => ({
    ...postMedia,
    media: postMedia.media
      ? { ...postMedia.media, sizeBytes: String(postMedia.media.sizeBytes) }
      : postMedia.media
  })) ?? []
})

// Lấy bảng tin (feed)
const getFeed = async (req, res, next) => {
  try {
    const userId = req.user.id
    const feed = await socialService.getFeed(userId, req.query)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: feed.posts.map(serializePost),
      pagination: feed.pagination
    })
  } catch (error) {
    next(error)
  }
}

// Xem chi tiết bài viết
const getPostById = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { postId } = req.params
    const post = await socialService.getPostById(userId, postId)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: serializePost(post)
    })
  } catch (error) {
    next(error)
  }
}

// Lấy ảnh bài viết sau khi kiểm tra quyền xem bài viết đó.
const getPostMediaContent = async (req, res, next) => {
  try {
    const post = await socialService.getPostById(req.user.id, req.params.postId)
    const postMedia = post.media.find((item) => item.mediaId === req.params.mediaId)

    if (!postMedia || !postMedia.media || postMedia.media.deletedAt) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        error: { code: 'POST_MEDIA_NOT_FOUND', message: 'Post image not found' }
      })
    }

    const absolutePath = path.resolve(uploadRoot, postMedia.media.storageKey)
    if (!absolutePath.startsWith(path.resolve(uploadRoot) + path.sep)) {
      throw new Error('Invalid media path')
    }

    const imageBuffer = await readFile(absolutePath)
    res.setHeader('Content-Type', postMedia.media.mimeType)
    res.setHeader('Content-Length', imageBuffer.length)
    res.setHeader('Cache-Control', 'private, max-age=3600')
    return res.status(StatusCodes.OK).send(imageBuffer)
  } catch (error) {
    next(error)
  }
}

// Tạo bài viết mới
const createPost = async (req, res, next) => {
  try {
    const userId = req.user.id
    const post = await socialService.createPost(userId, req.body)
    return res.status(StatusCodes.CREATED).json({
      success: true,
      data: serializePost(post)
    })
  } catch (error) {
    next(error)
  }
}

// Cập nhật bài viết
const updatePost = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { postId } = req.params
    const updated = await socialService.updatePost(userId, postId, req.body)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: serializePost(updated)
    })
  } catch (error) {
    next(error)
  }
}

// Xóa bài viết
const deletePost = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { postId } = req.params
    const result = await socialService.deletePost(userId, postId)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

// Thả cảm xúc reaction
const toggleReaction = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { postId } = req.params
    const { reactionType } = req.body
    const result = await socialService.toggleReaction(userId, postId, reactionType)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

// Xóa cảm xúc
const removeReaction = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { postId } = req.params
    const { reactionType } = req.body
    const result = await socialService.removeReaction(userId, postId, reactionType)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

// Lấy danh sách bình luận
const getComments = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { postId } = req.params
    const commentsData = await socialService.getComments(userId, postId, req.query)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: commentsData.comments,
      pagination: commentsData.pagination
    })
  } catch (error) {
    next(error)
  }
}

// Thêm bình luận
const addComment = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { postId } = req.params
    const { content } = req.body
    const comment = await socialService.addComment(userId, postId, content)
    return res.status(StatusCodes.CREATED).json({
      success: true,
      data: comment
    })
  } catch (error) {
    next(error)
  }
}

// Xóa bình luận
const deleteComment = async (req, res, next) => {
  try {
    const userId = req.user.id
    const { commentId } = req.params
    const result = await socialService.deleteComment(userId, commentId)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

export const socialController = {
  getFeed,
  getPostById,
  getPostMediaContent,
  createPost,
  updatePost,
  deletePost,
  toggleReaction,
  removeReaction,
  getComments,
  addComment,
  deleteComment
}
