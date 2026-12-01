import { StatusCodes } from 'http-status-codes';
import { socialService } from "./socialService.js";
import { readStoredPhoto } from "../media/mediaStorageAdapter.js";
const serializeMediaList = (postId, mediaList) => (mediaList ?? []).map(postMedia => ({
  id: postMedia.id,
  postId: postMedia.postId,
  mediaId: postMedia.mediaId,
  position: postMedia.position,
  createdAt: postMedia.createdAt,
  contentUrl: `/api/v1/posts/${postId}/media/${postMedia.mediaId}/content`,
  media: postMedia.media ? {
    id: postMedia.media.id,
    mimeType: postMedia.media.mimeType,
    sizeBytes: String(postMedia.media.sizeBytes),
    width: postMedia.media.width,
    height: postMedia.media.height,
    createdAt: postMedia.media.createdAt
  } : null
}));
const serializePost = post => {
  const {
    savedBy,
    ...rest
  } = post;
  return {
    ...rest,
    isSavedByMe: post.isSavedByMe ?? Boolean(savedBy?.length),
    media: serializeMediaList(post.id, post.media),
    sharedPost: post.sharedPost ? {
      ...post.sharedPost,
      media: serializeMediaList(post.id, post.sharedPost.media)
    } : null
  };
};

// Lấy bảng tin (feed)
const getFeed = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const feed = await socialService.getFeed(userId, req.query);
    return res.status(StatusCodes.OK).json({
      success: true,
      data: feed.posts.map(serializePost),
      pagination: feed.pagination
    });
  } catch (error) {
    next(error);
  }
};

// Lấy danh sách bài viết đã lưu
const getSavedPosts = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const saved = await socialService.getSavedPosts(userId, req.query);
    return res.status(StatusCodes.OK).json({
      success: true,
      data: saved.posts.map(serializePost),
      pagination: saved.pagination
    });
  } catch (error) {
    next(error);
  }
};

// Xem chi tiết bài viết
const getPostById = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const {
      postId
    } = req.params;
    const post = await socialService.getPostById(userId, postId);
    return res.status(StatusCodes.OK).json({
      success: true,
      data: serializePost(post)
    });
  } catch (error) {
    next(error);
  }
};

// Lấy ảnh bài viết qua LOCAL_PRIVATE_V1 sau khi kiểm tra quyền xem bài viết đó
const getPostMediaContent = async (req, res, next) => {
  try {
    const post = await socialService.getPostById(req.user.id, req.params.postId);
    const ownMedia = (post.media ?? []).find(item => item.mediaId === req.params.mediaId);
    const sharedMedia = !ownMedia && post.sharedPost ? (post.sharedPost.media ?? []).find(item => item.mediaId === req.params.mediaId) : null;
    const postMedia = ownMedia || sharedMedia;
    if (!postMedia || !postMedia.media || postMedia.media.deletedAt) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        error: {
          code: 'POST_MEDIA_NOT_FOUND',
          message: 'Post image not found'
        }
      });
    }
    const imageBuffer = await readStoredPhoto(postMedia.media, true);
    if (!imageBuffer) {
      return res.status(StatusCodes.NOT_FOUND).json({
        success: false,
        error: {
          code: 'POST_MEDIA_NOT_FOUND',
          message: 'Post image not found'
        }
      });
    }
    res.setHeader('Content-Type', postMedia.media.mimeType || 'image/jpeg');
    res.setHeader('Content-Length', imageBuffer.length);
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.status(StatusCodes.OK).send(imageBuffer);
  } catch (error) {
    next(error);
  }
};

// Tạo bài viết mới
const createPost = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const post = await socialService.createPost(userId, req.body);
    return res.status(StatusCodes.CREATED).json({
      success: true,
      data: serializePost(post)
    });
  } catch (error) {
    next(error);
  }
};

// Chia sẻ bài viết trong phạm vi được phép
const sharePost = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const {
      postId
    } = req.params;
    const post = await socialService.sharePost(userId, postId, req.body);
    return res.status(StatusCodes.CREATED).json({
      success: true,
      data: serializePost(post)
    });
  } catch (error) {
    next(error);
  }
};

// Lưu / bỏ lưu bài viết
const toggleSavePost = async (req, res, next) => {
  try {
    const result = await socialService.toggleSavePost(req.user.id, req.params.postId);
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};
const unsavePost = async (req, res, next) => {
  try {
    const result = await socialService.unsavePost(req.user.id, req.params.postId);
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

// Cập nhật bài viết
const updatePost = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const {
      postId
    } = req.params;
    const updated = await socialService.updatePost(userId, postId, req.body);
    return res.status(StatusCodes.OK).json({
      success: true,
      data: serializePost(updated)
    });
  } catch (error) {
    next(error);
  }
};

// Xóa bài viết
const deletePost = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const {
      postId
    } = req.params;
    const result = await socialService.deletePost(userId, postId);
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

// Thả cảm xúc vào bài viết
const toggleReaction = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const {
      postId
    } = req.params;
    const {
      reactionType
    } = req.body;
    const result = await socialService.toggleReaction(userId, postId, reactionType);
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

// Xóa cảm xúc khỏi bài viết
const removeReaction = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const {
      postId
    } = req.params;
    const {
      reactionType
    } = req.body;
    const result = await socialService.removeReaction(userId, postId, reactionType);
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};

// Lấy danh sách bình luận
const getComments = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const {
      postId
    } = req.params;
    const result = await socialService.getComments(userId, postId, req.query);
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result.comments,
      pagination: result.pagination
    });
  } catch (error) {
    next(error);
  }
};

// Thêm bình luận
const addComment = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const {
      postId
    } = req.params;
    const {
      content
    } = req.body;
    const comment = await socialService.addComment(userId, postId, content);
    return res.status(StatusCodes.CREATED).json({
      success: true,
      data: comment
    });
  } catch (error) {
    next(error);
  }
};

// Xóa bình luận
const deleteComment = async (req, res, next) => {
  try {
    const userId = req.user.id;
    const {
      commentId
    } = req.params;
    const result = await socialService.deleteComment(userId, commentId);
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result
    });
  } catch (error) {
    next(error);
  }
};
export const socialController = {
  getFeed,
  getSavedPosts,
  getPostById,
  getPostMediaContent,
  createPost,
  sharePost,
  toggleSavePost,
  unsavePost,
  updatePost,
  deletePost,
  toggleReaction,
  removeReaction,
  getComments,
  addComment,
  deleteComment
};