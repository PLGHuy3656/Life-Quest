import prisma from "../../config/database.js";
const buildPostIncludes = (viewerId = null) => ({
  user: {
    select: {
      id: true,
      username: true,
      profile: {
        select: {
          displayName: true,
          avatarUrl: true,
          title: true
        }
      }
    }
  },
  media: {
    orderBy: {
      position: 'asc'
    },
    include: {
      media: true
    }
  },
  sharedPost: {
    include: {
      user: {
        select: {
          id: true,
          username: true,
          profile: {
            select: {
              displayName: true,
              avatarUrl: true,
              title: true
            }
          }
        }
      },
      media: {
        orderBy: {
          position: 'asc'
        },
        include: {
          media: true
        }
      }
    }
  },
  reactions: {
    select: {
      id: true,
      userId: true,
      reactionType: true
    }
  },
  ...(viewerId ? {
    savedBy: {
      where: {
        userId: viewerId
      },
      select: {
        id: true
      }
    }
  } : {}),
  _count: {
    select: {
      reactions: true,
      savedBy: true,
      shares: {
        where: {
          deletedAt: null
        }
      },
      comments: {
        where: {
          deletedAt: null
        }
      }
    }
  }
});

// Lấy danh sách bài viết trên bảng tin (loại trừ người bị chặn kể cả bài PUBLIC; hỗ trợ lọc theo authorId)
const findFeedPosts = async (userId, friendIds, blockedUserIds = [], {
  skip = 0,
  take = 20,
  authorId = null
}) => {
  if (authorId && blockedUserIds.includes(authorId)) {
    return {
      posts: [],
      total: 0
    };
  }
  const where = {
    deletedAt: null,
    ...(authorId ? {
      userId: authorId
    } : blockedUserIds.length > 0 ? {
      userId: {
        notIn: blockedUserIds
      }
    } : {}),
    OR: [{
      visibility: 'PUBLIC'
    }, {
      userId
    }, {
      userId: {
        in: friendIds
      },
      visibility: 'FRIENDS'
    }]
  };
  const [posts, total] = await Promise.all([prisma.socialPost.findMany({
    where,
    skip: Number(skip),
    take: Number(take),
    include: buildPostIncludes(userId),
    orderBy: {
      createdAt: 'desc'
    }
  }), prisma.socialPost.count({
    where
  })]);
  return {
    posts,
    total
  };
};

// Lấy bài viết theo tác giả phục vụ Friend Profile (chỉ trả visibility được phép)
const findPostsByAuthor = async (authorId, visibilities, viewerId, {
  take = 20
} = {}) => {
  return await prisma.socialPost.findMany({
    where: {
      userId: authorId,
      deletedAt: null,
      visibility: {
        in: visibilities
      }
    },
    take: Number(take),
    include: buildPostIncludes(viewerId),
    orderBy: {
      createdAt: 'desc'
    }
  });
};

// Tìm bài viết theo ID
const findPostById = async (postId, viewerId = null) => {
  return await prisma.socialPost.findFirst({
    where: {
      id: postId,
      deletedAt: null
    },
    include: buildPostIncludes(viewerId)
  });
};

// Tạo bài viết mới
const createPost = async (userId, data) => {
  const mediaLinks = (data.mediaIds ?? []).map((mediaId, position) => ({
    position,
    media: {
      connect: {
        id: mediaId
      }
    }
  }));
  return await prisma.socialPost.create({
    data: {
      userId,
      postType: data.postType || 'MANUAL',
      caption: data.caption || null,
      visibility: data.visibility || 'FRIENDS',
      sourceType: data.sourceType || null,
      sourceId: data.sourceId || null,
      sharedPostId: data.sharedPostId || null,
      ...(mediaLinks.length > 0 ? {
        media: {
          create: mediaLinks
        }
      } : {})
    },
    include: buildPostIncludes(userId)
  });
};

// Cập nhật bài viết
const updatePost = async (postId, data, viewerId = null) => {
  return await prisma.socialPost.update({
    where: {
      id: postId
    },
    data,
    include: buildPostIncludes(viewerId)
  });
};
const findOwnedActiveMediaByIds = async (userId, mediaIds) => {
  if (mediaIds.length === 0) return [];
  return await prisma.media.findMany({
    where: {
      id: {
        in: mediaIds
      },
      ownerUserId: userId,
      status: 'READY',
      deletedAt: null
    },
    select: {
      id: true,
      storageKey: true
    }
  });
};

// Tìm ảnh minh chứng đã hoàn thành thuộc về userId để chia sẻ có chủ đích lên Social
const findCompletedExecutionProofMedia = async (userId, executionId) => {
  const execution = await prisma.questExecution.findFirst({
    where: {
      id: executionId,
      userId,
      status: 'COMPLETED'
    },
    include: {
      proofs: {
        where: {
          deletedAt: null
        },
        orderBy: {
          createdAt: 'desc'
        },
        take: 1,
        include: {
          media: true
        }
      }
    }
  });
  const proof = execution?.proofs?.[0];
  if (!proof || !proof.media || proof.media.deletedAt || proof.media.status !== 'READY') return null;
  return proof.media;
};

// Soft delete bài viết
const softDeletePost = async postId => {
  return await prisma.socialPost.update({
    where: {
      id: postId
    },
    data: {
      deletedAt: new Date()
    }
  });
};

// Saved posts
const findSavedPost = async (userId, postId) => {
  return await prisma.savedPost.findUnique({
    where: {
      userId_postId: {
        userId,
        postId
      }
    }
  });
};
const createSavedPost = async (userId, postId) => {
  return await prisma.savedPost.create({
    data: {
      userId,
      postId
    }
  });
};
const deleteSavedPost = async (userId, postId) => {
  return await prisma.savedPost.deleteMany({
    where: {
      userId,
      postId
    }
  });
};
const findSavedPostsByUser = async (userId, {
  skip = 0,
  take = 50
}) => {
  return await prisma.savedPost.findMany({
    where: {
      userId,
      post: {
        deletedAt: null
      }
    },
    skip: Number(skip),
    take: Number(take),
    orderBy: {
      createdAt: 'desc'
    },
    include: {
      post: {
        include: buildPostIncludes(userId)
      }
    }
  });
};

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
  });
};

// Thêm reaction
const createReaction = async (postId, userId, reactionType) => {
  return await prisma.postReaction.create({
    data: {
      postId,
      userId,
      reactionType
    }
  });
};

// Xóa reaction theo ID
const deleteReaction = async id => {
  return await prisma.postReaction.delete({
    where: {
      id
    }
  });
};

// Lấy danh sách bình luận theo bài viết
const findComments = async (postId, {
  skip = 0,
  take = 20
}) => {
  const where = {
    postId,
    deletedAt: null
  };
  const [comments, total] = await Promise.all([prisma.postComment.findMany({
    where,
    skip: Number(skip),
    take: Number(take),
    include: {
      user: {
        select: {
          id: true,
          username: true,
          profile: true
        }
      }
    },
    orderBy: {
      createdAt: 'asc'
    }
  }), prisma.postComment.count({
    where
  })]);
  return {
    comments,
    total
  };
};

// Tìm bình luận theo ID
const findCommentById = async commentId => {
  return await prisma.postComment.findFirst({
    where: {
      id: commentId,
      deletedAt: null
    },
    include: {
      post: true
    }
  });
};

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
  });
};

// Xóa bình luận
const softDeleteComment = async commentId => {
  return await prisma.postComment.update({
    where: {
      id: commentId
    },
    data: {
      deletedAt: new Date()
    }
  });
};
export const socialRepository = {
  findFeedPosts,
  findPostsByAuthor,
  findPostById,
  findOwnedActiveMediaByIds,
  findCompletedExecutionProofMedia,
  createPost,
  updatePost,
  softDeletePost,
  findSavedPost,
  createSavedPost,
  deleteSavedPost,
  findSavedPostsByUser,
  findReaction,
  createReaction,
  deleteReaction,
  findComments,
  findCommentById,
  createComment,
  softDeleteComment
};