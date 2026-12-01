import prisma from "../../config/database.js";

// Lấy danh sách bạn bè chính thức (status = 'ACCEPTED')
const findFriends = async userId => {
  return await prisma.friendship.findMany({
    where: {
      OR: [{
        requesterId: userId,
        status: 'ACCEPTED'
      }, {
        receiverId: userId,
        status: 'ACCEPTED'
      }]
    },
    include: {
      requester: {
        select: {
          id: true,
          username: true,
          profile: true,
          gamification: {
            select: {
              level: true,
              totalXp: true
            }
          }
        }
      },
      receiver: {
        select: {
          id: true,
          username: true,
          profile: true,
          gamification: {
            select: {
              level: true,
              totalXp: true
            }
          }
        }
      }
    },
    orderBy: {
      acceptedAt: 'desc'
    }
  });
};

// Lấy danh sách người dùng do tài khoản hiện tại chặn
const findBlockedUsers = async userId => {
  return await prisma.friendship.findMany({
    where: {
      requesterId: userId,
      status: 'BLOCKED'
    },
    include: {
      receiver: {
        select: {
          id: true,
          username: true,
          profile: {
            select: {
              displayName: true,
              avatarUrl: true,
              title: true
            }
          },
          gamification: {
            select: {
              level: true
            }
          }
        }
      }
    },
    orderBy: {
      blockedAt: 'desc'
    }
  });
};

// Lấy danh sách userId có quan hệ BLOCKED (hai chiều) với userId hiện tại
const findBlockedUserIds = async userId => {
  const blocked = await prisma.friendship.findMany({
    where: {
      status: 'BLOCKED',
      OR: [{
        requesterId: userId
      }, {
        receiverId: userId
      }]
    },
    select: {
      requesterId: true,
      receiverId: true
    }
  });
  return blocked.map(b => b.requesterId === userId ? b.receiverId : b.requesterId);
};

// Tìm kiếm người dùng theo username/displayName (không tìm theo email, ẩn người bị chặn)
const searchUsers = async (queryText, currentUserId) => {
  const blockedIds = await findBlockedUserIds(currentUserId);
  const users = await prisma.user.findMany({
    where: {
      id: {
        notIn: [currentUserId, ...blockedIds]
      },
      deletedAt: null,
      status: 'ACTIVE',
      NOT: {
        OR: [{
          receivedFriendships: {
            some: {
              requesterId: currentUserId,
              status: 'BLOCKED'
            }
          }
        }, {
          sentFriendships: {
            some: {
              receiverId: currentUserId,
              status: 'BLOCKED'
            }
          }
        }]
      },
      OR: [{
        username: {
          contains: queryText,
          mode: 'insensitive'
        }
      }, {
        profile: {
          displayName: {
            contains: queryText,
            mode: 'insensitive'
          }
        }
      }]
    },
    select: {
      id: true,
      username: true,
      profile: {
        select: {
          displayName: true,
          avatarUrl: true,
          title: true,
          bio: true
        }
      },
      settings: {
        select: {
          privacyMode: true
        }
      },
      gamification: {
        select: {
          level: true
        }
      }
    },
    take: 20
  });
  if (users.length === 0) return [];
  const userIds = users.map(u => u.id);
  const relations = await prisma.friendship.findMany({
    where: {
      OR: [{
        requesterId: currentUserId,
        receiverId: {
          in: userIds
        }
      }, {
        requesterId: {
          in: userIds
        },
        receiverId: currentUserId
      }]
    },
    select: {
      id: true,
      requesterId: true,
      receiverId: true,
      status: true
    }
  });
  const relByOtherId = new Map();
  for (const r of relations) {
    const otherId = r.requesterId === currentUserId ? r.receiverId : r.requesterId;
    let relationshipStatus = 'NONE';
    if (r.status === 'ACCEPTED') relationshipStatus = 'ACCEPTED';else if (r.status === 'PENDING') {
      relationshipStatus = r.requesterId === currentUserId ? 'PENDING_OUTGOING' : 'PENDING_INCOMING';
    } else if (r.status === 'DECLINED') {
      relationshipStatus = 'DECLINED';
    }
    relByOtherId.set(otherId, {
      friendshipId: r.id,
      relationshipStatus
    });
  }
  return users.map(({
    settings,
    profile,
    ...user
  }) => {
    const rel = relByOtherId.get(user.id);
    const privacy = settings?.privacyMode ?? 'FRIENDS';
    const canViewAvatar = privacy === 'PUBLIC' || privacy === 'FRIENDS' && rel?.relationshipStatus === 'ACCEPTED';
    return {
      ...user,
      profile: profile && {
        ...profile,
        avatarUrl: canViewAvatar ? profile.avatarUrl : null
      },
      friendshipId: rel?.friendshipId ?? null,
      relationshipStatus: rel?.relationshipStatus ?? 'NONE'
    };
  });
};

// Lấy danh sách yêu cầu kết bạn
const findFriendRequests = async (userId, type = 'incoming') => {
  const where = {
    status: 'PENDING'
  };
  if (type === 'incoming') {
    where.receiverId = userId;
  } else {
    where.requesterId = userId;
  }
  return await prisma.friendship.findMany({
    where,
    include: {
      requester: {
        select: {
          id: true,
          username: true,
          profile: true
        }
      },
      receiver: {
        select: {
          id: true,
          username: true,
          profile: true
        }
      }
    },
    orderBy: {
      createdAt: 'desc'
    }
  });
};

// Tạo quan hệ BLOCKED mới khi chưa có bản ghi trước đó
const createBlockedFriendship = async (requesterId, receiverId, db = prisma) => {
  return await db.friendship.create({
    data: {
      requesterId,
      receiverId,
      status: 'BLOCKED',
      blockedAt: new Date()
    }
  });
};

// Khóa cặp userId theo thứ tự chuẩn hóa để chống race condition khi gửi lời mời đồng thời
const withPairLock = async (userId1, userId2, callback) => {
  const [minId, maxId] = userId1 < userId2 ? [userId1, userId2] : [userId2, userId1];
  const lockKey = `friendship:${minId}:${maxId}`;
  return await prisma.$transaction(async tx => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`;
    return await callback(tx);
  });
};

// Tìm kiếm mối quan hệ giữa 2 người dùng
const findRelationshipBetween = async (userId1, userId2, db = prisma) => {
  return await db.friendship.findFirst({
    where: {
      OR: [{
        requesterId: userId1,
        receiverId: userId2
      }, {
        requesterId: userId2,
        receiverId: userId1
      }]
    }
  });
};
const findActiveUserById = async userId => {
  return await prisma.user.findFirst({
    where: {
      id: userId,
      status: 'ACTIVE',
      deletedAt: null
    },
    select: {
      id: true
    }
  });
};

// Lấy thông tin hồ sơ được phép chia sẻ (strict allowlist — không lộ email, passwordHash, tasks, proofs, calendar)
const findUserProfileSummary = async targetUserId => {
  const user = await prisma.user.findFirst({
    where: {
      id: targetUserId,
      status: 'ACTIVE',
      deletedAt: null
    },
    select: {
      id: true,
      username: true,
      createdAt: true,
      profile: {
        select: {
          displayName: true,
          bio: true,
          title: true,
          avatarUrl: true
        }
      },
      settings: {
        select: {
          privacyMode: true
        }
      },
      gamification: {
        select: {
          level: true
        }
      }
    }
  });
  if (!user) return null;
  const friendCount = await prisma.friendship.count({
    where: {
      status: 'ACCEPTED',
      OR: [{
        requesterId: targetUserId
      }, {
        receiverId: targetUserId
      }]
    }
  });
  return {
    ...user,
    friendCount
  };
};

// Tìm quan hệ theo ID
const findFriendshipById = async id => {
  return await prisma.friendship.findUnique({
    where: {
      id
    },
    include: {
      requester: {
        select: {
          id: true,
          username: true,
          profile: true
        }
      },
      receiver: {
        select: {
          id: true,
          username: true,
          profile: true
        }
      }
    }
  });
};

// Tạo lời mời kết bạn mới
const createFriendship = async (requesterId, receiverId, db = prisma) => {
  return await db.friendship.create({
    data: {
      requesterId,
      receiverId,
      status: 'PENDING'
    },
    include: {
      requester: {
        select: {
          id: true,
          username: true,
          profile: true
        }
      },
      receiver: {
        select: {
          id: true,
          username: true,
          profile: true
        }
      }
    }
  });
};

// Cập nhật trạng thái quan hệ bạn bè
const updateFriendship = async (id, data, db = prisma, expected = {}) => {
  return await db.friendship.update({
    where: {
      id,
      ...expected
    },
    data,
    include: {
      requester: {
        select: {
          id: true,
          username: true,
          profile: true
        }
      },
      receiver: {
        select: {
          id: true,
          username: true,
          profile: true
        }
      }
    }
  });
};

// Xóa quan hệ bạn bè
const deleteFriendship = async (id, db = prisma) => {
  return await db.friendship.delete({
    where: {
      id
    }
  });
};
const deletePendingOutgoingRequest = async (id, requesterId, db = prisma) => {
  return await db.friendship.deleteMany({
    where: {
      id,
      requesterId,
      status: 'PENDING'
    }
  });
};

// Tạo bản ghi Poke
const createPoke = async (senderId, receiverId) => {
  return await prisma.poke.create({
    data: {
      senderId,
      receiverId
    }
  });
};

// Tìm lượt poke gần nhất giữa 2 người
const findLastPoke = async (senderId, receiverId) => {
  return await prisma.poke.findFirst({
    where: {
      senderId,
      receiverId
    },
    orderBy: {
      createdAt: 'desc'
    }
  });
};
export const friendsRepository = {
  findFriends,
  findBlockedUsers,
  findBlockedUserIds,
  searchUsers,
  findFriendRequests,
  findRelationshipBetween,
  findActiveUserById,
  findUserProfileSummary,
  findFriendshipById,
  createFriendship,
  createBlockedFriendship,
  withPairLock,
  updateFriendship,
  deleteFriendship,
  deletePendingOutgoingRequest,
  createPoke,
  findLastPoke
};