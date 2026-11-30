import prisma from '../../config/database.js'
import { mediaStorageAdapter } from '../media/mediaStorageAdapter.js'

const enrichPostsWithMedia = async (posts, tx) => {
  if (!posts || posts.length === 0) return posts
  const db = tx || prisma

  const proofIds = posts
    .filter((p) => p.sourceType === 'QUEST_PROOF' && p.sourceId)
    .map((p) => p.sourceId)

  const mediaIds = posts
    .filter((p) => p.sourceType === 'MEDIA' && p.sourceId)
    .map((p) => p.sourceId)

  const proofMap = new Map()
  if (proofIds.length > 0) {
    const proofs = await db.questProof.findMany({
      where: { id: { in: proofIds } },
      include: {
        media: true,
        execution: {
          include: {
            quest: { select: { id: true, title: true } }
          }
        }
      }
    })
    for (const proof of proofs) {
      proofMap.set(proof.id, proof)
    }
  }

  const mediaMap = new Map()
  if (mediaIds.length > 0) {
    const medias = await db.media.findMany({
      where: { id: { in: mediaIds } }
    })
    for (const media of medias) {
      mediaMap.set(media.id, media)
    }
  }

  return posts.map((post) => {
    if (post.sourceType === 'QUEST_PROOF' && post.sourceId && proofMap.has(post.sourceId)) {
      const proof = proofMap.get(post.sourceId)
      const formattedMedia = proof.media ? mediaStorageAdapter.formatMedia(proof.media) : null
      return {
        ...post,
        media: formattedMedia,
        mediaUrl: formattedMedia?.url || null,
        questTitle: proof.execution?.quest?.title || null
      }
    }
    if (post.sourceType === 'MEDIA' && post.sourceId && mediaMap.has(post.sourceId)) {
      const formattedMedia = mediaStorageAdapter.formatMedia(mediaMap.get(post.sourceId))
      return {
        ...post,
        media: formattedMedia,
        mediaUrl: formattedMedia?.url || null
      }
    }
    return {
      ...post,
      media: null,
      mediaUrl: null
    }
  })
}

// Lấy danh sách bài viết trên bảng tin
const findFeedPosts = async (userId, friendIds, { skip = 0, take = 20 }) => {
  const where = {
    deletedAt: null,
    OR: [
      { visibility: 'PUBLIC' },
      { userId: userId },
      {
        userId: { in: friendIds },
        visibility: 'FRIENDS'
      }
    ]
  }

  const [posts, total] = await Promise.all([
    prisma.socialPost.findMany({
      where,
      skip: Number(skip) || 0,
      take: Number(take) || 20,
      include: {
        user: {
          select: {
            id: true,
            username: true,
            profile: true
          }
        },
        reactions: {
          select: {
            id: true,
            userId: true,
            reactionType: true
          }
        },
        _count: {
          select: {
            reactions: true,
            comments: true
          }
        }
      },
      orderBy: { createdAt: 'desc' }
    }),
    prisma.socialPost.count({ where })
  ])

  return { posts: await enrichPostsWithMedia(posts), total }
}

// Tìm bài viết theo ID
const findPostById = async (postId, tx) => {
  const db = tx || prisma
  const post = await db.socialPost.findFirst({
    where: {
      id: postId,
      deletedAt: null
    },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          profile: true
        }
      },
      reactions: {
        select: {
          id: true,
          userId: true,
          reactionType: true
        }
      },
      _count: {
        select: {
          reactions: true,
          comments: true
        }
      }
    }
  })
  if (!post) return null
  const [enriched] = await enrichPostsWithMedia([post], db)
  return enriched
}

const findPostBySource = async (sourceType, sourceId, tx) => {
  const db = tx || prisma
  const post = await db.socialPost.findFirst({
    where: {
      sourceType,
      sourceId,
      deletedAt: null
    },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          profile: true
        }
      }
    }
  })
  if (!post) return null
  const [enriched] = await enrichPostsWithMedia([post], db)
  return enriched
}

// Tạo bài viết mới
const createPost = async (userId, data, tx) => {
  const db = tx || prisma
  const post = await db.socialPost.create({
    data: {
      userId,
      postType: data.postType || 'MANUAL',
      caption: data.caption || null,
      visibility: data.visibility || 'FRIENDS',
      sourceType: data.sourceType || null,
      sourceId: data.sourceId || null,
      imageShape: data.imageShape || 'RECTANGLE'
    },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          profile: true
        }
      },
      reactions: {
        select: {
          id: true,
          userId: true,
          reactionType: true
        }
      },
      _count: {
        select: {
          reactions: true,
          comments: true
        }
      }
    }
  })
  const [enriched] = await enrichPostsWithMedia([post], db)
  return enriched
}

// Cập nhật bài viết
const updatePost = async (postId, data, tx) => {
  const db = tx || prisma
  const post = await db.socialPost.update({
    where: { id: postId },
    data,
    include: {
      user: {
        select: {
          id: true,
          username: true,
          profile: true
        }
      },
      reactions: {
        select: {
          id: true,
          userId: true,
          reactionType: true
        }
      },
      _count: {
        select: {
          reactions: true,
          comments: true
        }
      }
    }
  })
  const [enriched] = await enrichPostsWithMedia([post], db)
  return enriched
}

// Soft delete bài viết
const softDeletePost = async (postId) => {
  return await prisma.socialPost.update({
    where: { id: postId },
    data: { deletedAt: new Date() }
  })
}

// Tìm reaction cụ thể
const findReaction = async (postId, userId, reactionType) => {
  return await prisma.postReaction.findUnique({
    where: {
      postId_userId_reactionType: {
        postId,
        userId,
        reactionType
      }
    }
  })
}

// Thêm reaction
const createReaction = async (postId, userId, reactionType) => {
  return await prisma.postReaction.create({
    data: {
      postId,
      userId,
      reactionType
    }
  })
}

// Xóa reaction theo ID
const deleteReaction = async (id) => {
  return await prisma.postReaction.delete({
    where: { id }
  })
}

// Lấy danh sách bình luận theo bài viết
const findComments = async (postId, { skip = 0, take = 20 }) => {
  const where = {
    postId,
    deletedAt: null
  }

  const [comments, total] = await Promise.all([
    prisma.postComment.findMany({
      where,
      skip,
      take,
      include: {
        user: {
          select: {
            id: true,
            username: true,
            profile: true
          }
        }
      },
      orderBy: { createdAt: 'asc' }
    }),
    prisma.postComment.count({ where })
  ])

  return { comments, total }
}

// Tìm bình luận theo ID
const findCommentById = async (commentId) => {
  return await prisma.postComment.findFirst({
    where: {
      id: commentId,
      deletedAt: null
    },
    include: {
      post: true
    }
  })
}

// Tạo bình luận mới
const createComment = async (postId, userId, content) => {
  return await prisma.postComment.create({
    data: {
      postId,
      userId,
      content
    },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          profile: true
        }
      }
    }
  })
}

// Xóa bình luận
const softDeleteComment = async (commentId) => {
  return await prisma.postComment.update({
    where: { id: commentId },
    data: { deletedAt: new Date() }
  })
}

export const socialRepository = {
  findFeedPosts,
  findPostById,
  findPostBySource,
  createPost,
  updatePost,
  softDeletePost,
  findReaction,
  createReaction,
  deleteReaction,
  findComments,
  findCommentById,
  createComment,
  softDeleteComment
}
