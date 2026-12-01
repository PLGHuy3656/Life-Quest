import { socialRepository } from "./socialRepository.js";
import { friendsRepository } from "../friends/friendsRepository.js";
import ApiError from "../../common/errors/ApiError.js";
import { eventBus } from "../../common/events/eventBus.js";
import { EVENT_TYPES } from "../../common/events/eventTypes.js";

// Kiểm tra quyền xem bài viết (bắt buộc kiểm tra BLOCKED hai chiều trước cả PUBLIC)
const ensureCanViewPost = async (userId, post) => {
  if (!post || post.deletedAt) {
    throw new ApiError(404, 'Post not found', 'POST_NOT_FOUND');
  }
  if (post.userId === userId) {
    return true;
  }
  const friendship = await friendsRepository.findRelationshipBetween(userId, post.userId);
  if (friendship?.status === 'BLOCKED') {
    throw new ApiError(403, 'You cannot access this post', 'POST_ACCESS_DENIED');
  }
  if (post.visibility === 'PUBLIC') {
    return true;
  }
  if (post.visibility === 'PRIVATE') {
    throw new ApiError(403, 'This post is private', 'POST_PRIVATE');
  }

  // visibility === 'FRIENDS'
  if (!friendship || friendship.status !== 'ACCEPTED') {
    throw new ApiError(403, 'This post is only visible to friends', 'POST_FRIENDS_ONLY');
  }
  return true;
};
const canViewPostSilently = async (userId, post) => {
  try {
    await ensureCanViewPost(userId, post);
    return true;
  } catch {
    return false;
  }
};

// Không bao giờ để bài chia sẻ làm lộ nội dung bài gốc khi quyền riêng tư/kết bạn/chặn thay đổi
const sanitizePostForViewer = async (viewerId, post) => {
  const isSavedByMe = Boolean(post.savedBy?.length);
  if (!post.sharedPostId) {
    return {
      ...post,
      isSavedByMe,
      sharedPostUnavailable: false
    };
  }
  if (!post.sharedPost || post.sharedPost.deletedAt) {
    return {
      ...post,
      isSavedByMe,
      sharedPost: null,
      sharedPostUnavailable: true
    };
  }
  const canViewShared = await canViewPostSilently(viewerId, post.sharedPost);
  if (!canViewShared) {
    return {
      ...post,
      isSavedByMe,
      sharedPost: null,
      sharedPostUnavailable: true
    };
  }
  return {
    ...post,
    isSavedByMe,
    sharedPostUnavailable: false
  };
};

// Lấy danh sách bài viết trên bảng tin (feed) — hỗ trợ lọc theo authorId cho Friend Profile
const getFeed = async (userId, {
  page = 1,
  limit = 20,
  authorId = null
}) => {
  const pageNumber = Number(page);
  const limitNumber = Number(limit);
  const [friendships, blockedUserIds] = await Promise.all([friendsRepository.findFriends(userId), friendsRepository.findBlockedUserIds(userId)]);
  const friendIds = friendships.map(f => f.requesterId === userId ? f.receiverId : f.requesterId);
  const skip = (pageNumber - 1) * limitNumber;
  const {
    posts,
    total
  } = await socialRepository.findFeedPosts(userId, friendIds, blockedUserIds, {
    skip,
    take: limitNumber,
    authorId
  });
  const sanitized = await Promise.all(posts.map(p => sanitizePostForViewer(userId, p)));
  return {
    posts: sanitized,
    pagination: {
      page: pageNumber,
      limit: limitNumber,
      total,
      totalPages: Math.ceil(total / limitNumber)
    }
  };
};

// Lấy danh sách bài viết đã lưu (lọc lại theo quyền xem hiện tại)
const getSavedPosts = async (userId, {
  page = 1,
  limit = 20
}) => {
  const pageNumber = Number(page);
  const limitNumber = Number(limit);
  const skip = (pageNumber - 1) * limitNumber;
  const rows = await socialRepository.findSavedPostsByUser(userId, {
    skip,
    take: limitNumber
  });
  const visiblePosts = [];
  for (const row of rows) {
    if (await canViewPostSilently(userId, row.post)) {
      visiblePosts.push(await sanitizePostForViewer(userId, {
        ...row.post,
        savedAt: row.createdAt
      }));
    }
  }
  return {
    posts: visiblePosts,
    pagination: {
      page: pageNumber,
      limit: limitNumber,
      total: visiblePosts.length,
      totalPages: Math.max(1, Math.ceil(visiblePosts.length / limitNumber))
    }
  };
};

// Xem chi tiết một bài viết
const getPostById = async (userId, postId) => {
  const post = await socialRepository.findPostById(postId, userId);
  if (!post) {
    throw new ApiError(404, 'Post not found', 'POST_NOT_FOUND');
  }
  await ensureCanViewPost(userId, post);
  return await sanitizePostForViewer(userId, post);
};

// Tạo bài viết mới (text, image, mixed, hoặc chia sẻ minh chứng đã hoàn thành có chủ đích)
const createPost = async (userId, data) => {
  let mediaIds = [...(data.mediaIds ?? [])];

  // Hỗ trợ chia sẻ minh chứng đã hoàn thành của chính người dùng (không sao chép file, không cộng thưởng)
  if (data.sourceType === 'EXECUTION_PROOF' && data.sourceId) {
    const proofMedia = await socialRepository.findCompletedExecutionProofMedia(userId, data.sourceId);
    if (!proofMedia) {
      throw new ApiError(404, 'Completed execution proof not found', 'PROOF_NOT_FOUND');
    }
    if (!mediaIds.includes(proofMedia.id)) {
      mediaIds = [proofMedia.id, ...mediaIds].slice(0, 8);
    }
  }
  const trimmedCaption = typeof data.caption === 'string' ? data.caption.trim() : '';
  if (!trimmedCaption && mediaIds.length === 0) {
    throw new ApiError(400, 'Post must include caption text or at least one image', 'POST_EMPTY');
  }
  if (mediaIds.length > 0) {
    const ownedMedia = await socialRepository.findOwnedActiveMediaByIds(userId, mediaIds);
    if (ownedMedia.length !== mediaIds.length) {
      throw new ApiError(403, 'Bài viết chỉ được đính kèm ảnh do bạn tải lên', 'POST_MEDIA_ACCESS_DENIED');
    }
  }
  const created = await socialRepository.createPost(userId, {
    ...data,
    caption: trimmedCaption || null,
    mediaIds
  });
  return await sanitizePostForViewer(userId, created);
};

// Chia sẻ bài viết trong phạm vi được phép (không vượt quyền riêng tư bài gốc)
const sharePost = async (userId, postId, data = {}) => {
  const original = await socialRepository.findPostById(postId, userId);
  if (!original) {
    throw new ApiError(404, 'Post not found', 'POST_NOT_FOUND');
  }
  await ensureCanViewPost(userId, original);
  if (original.visibility === 'PRIVATE' && original.userId !== userId) {
    throw new ApiError(403, 'Cannot share a private post', 'POST_PRIVATE_CANNOT_SHARE');
  }

  // Tránh chia sẻ lồng nhiều tầng: luôn trỏ về bài gốc nếu đang share lại một bài share
  const targetOriginalId = original.sharedPostId || original.id;
  const shared = await socialRepository.createPost(userId, {
    postType: 'SHARED',
    caption: typeof data.caption === 'string' && data.caption.trim() ? data.caption.trim() : null,
    visibility: data.visibility || 'FRIENDS',
    sourceType: 'SHARED_POST',
    sourceId: targetOriginalId,
    sharedPostId: targetOriginalId,
    mediaIds: []
  });
  return await sanitizePostForViewer(userId, shared);
};

// Lưu / bỏ lưu bài viết (toggle)
const toggleSavePost = async (userId, postId) => {
  const post = await socialRepository.findPostById(postId, userId);
  if (!post) {
    throw new ApiError(404, 'Post not found', 'POST_NOT_FOUND');
  }
  await ensureCanViewPost(userId, post);
  const existing = await socialRepository.findSavedPost(userId, postId);
  if (existing) {
    await socialRepository.deleteSavedPost(userId, postId);
    return {
      saved: false,
      postId
    };
  }
  try {
    await socialRepository.createSavedPost(userId, postId);
  } catch (err) {
    if (err?.code !== 'P2002') throw err;
  }
  return {
    saved: true,
    postId
  };
};
const unsavePost = async (userId, postId) => {
  await socialRepository.deleteSavedPost(userId, postId);
  return {
    saved: false,
    postId
  };
};

// Cập nhật bài viết
const updatePost = async (userId, postId, data) => {
  const post = await socialRepository.findPostById(postId, userId);
  if (!post) {
    throw new ApiError(404, 'Post not found', 'POST_NOT_FOUND');
  }
  if (post.userId !== userId) {
    throw new ApiError(403, 'You can only update your own posts', 'NOT_POST_OWNER');
  }
  const updated = await socialRepository.updatePost(postId, data, userId);
  return await sanitizePostForViewer(userId, updated);
};

// Xóa bài viết (soft delete)
const deletePost = async (userId, postId) => {
  const post = await socialRepository.findPostById(postId, userId);
  if (!post) {
    throw new ApiError(404, 'Post not found', 'POST_NOT_FOUND');
  }
  if (post.userId !== userId) {
    throw new ApiError(403, 'You can only delete your own posts', 'NOT_POST_OWNER');
  }
  await socialRepository.softDeletePost(postId);
  return {
    success: true,
    message: 'Post deleted successfully'
  };
};

// Thả cảm xúc vào bài viết (toggle)
const toggleReaction = async (userId, postId, reactionType) => {
  const post = await socialRepository.findPostById(postId, userId);
  if (!post) {
    throw new ApiError(404, 'Post not found', 'POST_NOT_FOUND');
  }
  await ensureCanViewPost(userId, post);
  const existing = await socialRepository.findReaction(postId, userId, reactionType);
  if (existing) {
    await socialRepository.deleteReaction(existing.id);
    return {
      reacted: false,
      reactionType,
      message: 'Reaction removed'
    };
  }
  let reaction;
  try {
    reaction = await socialRepository.createReaction(postId, userId, reactionType);
  } catch (err) {
    if (err?.code === 'P2002') {
      const concurrent = await socialRepository.findReaction(postId, userId, reactionType);
      return {
        reacted: true,
        reaction: concurrent,
        message: 'Reaction added'
      };
    }
    throw err;
  }
  try {
    eventBus.emit(EVENT_TYPES.POST_REACTED, {
      postId,
      postOwnerId: post.userId,
      actorId: userId,
      reactionType
    });
  } catch {/* ignore */}
  return {
    reacted: true,
    reaction,
    message: 'Reaction added'
  };
};

// Xóa cảm xúc
const removeReaction = async (userId, postId, reactionType) => {
  const post = await socialRepository.findPostById(postId, userId);
  if (!post) {
    throw new ApiError(404, 'Post not found', 'POST_NOT_FOUND');
  }
  await ensureCanViewPost(userId, post);
  const existing = await socialRepository.findReaction(postId, userId, reactionType);
  if (existing) {
    await socialRepository.deleteReaction(existing.id);
  }
  return {
    success: true,
    message: 'Reaction removed successfully'
  };
};

// Lấy danh sách bình luận
const getComments = async (userId, postId, {
  page = 1,
  limit = 20
}) => {
  const pageNumber = Number(page);
  const limitNumber = Number(limit);
  const post = await socialRepository.findPostById(postId, userId);
  if (!post) {
    throw new ApiError(404, 'Post not found', 'POST_NOT_FOUND');
  }
  await ensureCanViewPost(userId, post);
  const skip = (pageNumber - 1) * limitNumber;
  const {
    comments,
    total
  } = await socialRepository.findComments(postId, {
    skip,
    take: limitNumber
  });
  return {
    comments,
    pagination: {
      page: pageNumber,
      limit: limitNumber,
      total,
      totalPages: Math.ceil(total / limitNumber)
    }
  };
};

// Thêm bình luận
const addComment = async (userId, postId, content) => {
  const post = await socialRepository.findPostById(postId, userId);
  if (!post) {
    throw new ApiError(404, 'Post not found', 'POST_NOT_FOUND');
  }
  await ensureCanViewPost(userId, post);
  const comment = await socialRepository.createComment(postId, userId, content);
  try {
    eventBus.emit(EVENT_TYPES.POST_COMMENTED, {
      postId,
      postOwnerId: post.userId,
      actorId: userId,
      commentId: comment.id
    });
  } catch {/* ignore */}
  return comment;
};

// Xóa bình luận
const deleteComment = async (userId, commentId) => {
  const comment = await socialRepository.findCommentById(commentId);
  if (!comment) {
    throw new ApiError(404, 'Comment not found', 'COMMENT_NOT_FOUND');
  }
  if (comment.userId !== userId && comment.post.userId !== userId) {
    throw new ApiError(403, 'You do not have permission to delete this comment', 'FORBIDDEN');
  }
  await socialRepository.softDeleteComment(commentId);
  return {
    success: true,
    message: 'Comment deleted successfully'
  };
};

// Trả về bản tóm tắt bài viết đã kiểm quyền cho viewer (dùng cho POST_SHARE trong Messenger — không snapshot text riêng tư)
const getAuthorizedPostSummary = async (viewerId, postId) => {
  if (!postId) return null;
  const post = await socialRepository.findPostById(postId, viewerId);
  if (!post || post.deletedAt) return null;
  if (!(await canViewPostSilently(viewerId, post))) return null;
  const firstMedia = post.media?.[0];
  return {
    id: post.id,
    caption: post.caption,
    visibility: post.visibility,
    createdAt: post.createdAt,
    author: {
      id: post.user.id,
      username: post.user.username,
      displayName: post.user.profile?.displayName || post.user.username,
      avatarUrl: post.user.profile?.avatarUrl || null
    },
    mediaCount: post.media?.length || 0,
    firstMediaUrl: firstMedia ? `/api/v1/posts/${post.id}/media/${firstMedia.mediaId}/content` : null
  };
};
export const socialService = {
  getFeed,
  getSavedPosts,
  getPostById,
  getAuthorizedPostSummary,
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