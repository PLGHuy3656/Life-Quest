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

  const postIds = posts.map((p) => p.id)
  const postMediaMap = new Map()
  if (postIds.length > 0) {
    const postMediaRows = await db.socialPostMedia.findMany({
      where: { postId: { in: postIds } },
      orderBy: { position: 'asc' },
      include: { media: true }
    })
    for (const row of postMediaRows) {
      if (!row.media) continue
      const formatted = mediaStorageAdapter.formatMedia(row.media)
      if (!formatted) continue
      const list = postMediaMap.get(row.postId) || []
      list.push(formatted)
      postMediaMap.set(row.postId, list)
    }
  }

  return posts.map((post) => {
    const multiMedias = postMediaMap.get(post.id) || []
    if (multiMedias.length > 0) {
      const mediaUrls = multiMedias.map((m) => m.url).filter(Boolean)
      const mediaIdsList = multiMedias.map((m) => m.id).filter(Boolean)
      return {
        ...post,
        media: multiMedias[0] || null,
        mediaUrl: mediaUrls[0] || null,
        mediaUrls,
        mediaIds: mediaIdsList
      }
    }
    if (post.sourceType === 'QUEST_PROOF' && post.sourceId && proofMap.has(post.sourceId)) {
      const proof = proofMap.get(post.sourceId)
      const formattedMedia = proof.media ? mediaStorageAdapter.formatMedia(proof.media) : null
      const url = formattedMedia?.url || null
      return {
        ...post,
        media: formattedMedia,
        mediaUrl: url,
        mediaUrls: url ? [url] : [],
        mediaIds: formattedMedia?.id ? [formattedMedia.id] : [],
        questTitle: proof.execution?.quest?.title || null
      }
    }
    if (post.sourceType === 'MEDIA' && post.sourceId && mediaMap.has(post.sourceId)) {
      const formattedMedia = mediaStorageAdapter.formatMedia(mediaMap.get(post.sourceId))
      const url = formattedMedia?.url || null
      return {
        ...post,
        media: formattedMedia,
        mediaUrl: url,
        mediaUrls: url ? [url] : [],
        mediaIds: formattedMedia?.id ? [formattedMedia.id] : []
      }
    }
    return {
      ...post,
      media: null,
      mediaUrl: null,
      mediaUrls: [],
      mediaIds: []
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
  const uniqueMediaIds = Array.isArray(data.mediaIds)
    ? [...new Set(data.mediaIds.filter((id) => typeof id === 'string' && id.trim().length > 0))]
    : []

  const runCreate = async (db) => {
    const resolvedSourceType = data.sourceType || (uniqueMediaIds.length > 0 ? 'MEDIA' : null)
    const resolvedSourceId = data.sourceId || (uniqueMediaIds.length > 0 ? uniqueMediaIds[0] : null)

    const post = await db.socialPost.create({
      data: {
        userId,
        postType: data.postType || 'MANUAL',
        caption: data.caption || null,
        visibility: data.visibility || 'FRIENDS',
        sourceType: resolvedSourceType,
        sourceId: resolvedSourceId,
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

    if (uniqueMediaIds.length > 0) {
      await db.socialPostMedia.createMany({
        data: uniqueMediaIds.map((mediaId, idx) => ({
          postId: post.id,
          mediaId,
          position: idx
        })),
        skipDuplicates: true
      })
    }

    const [enriched] = await enrichPostsWithMedia([post], db)
    return enriched
  }

  if (tx) {
    return await runCreate(tx)
  }
  return await prisma.$transaction(runCreate)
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
