import prisma from '../../config/database.js'

// Lấy danh sách Duo của User
const findUserDuos = async (userId, { status } = {}) => {
  const where = {
    members: {
      some: {
        userId
      }
    }
  }

  if (status) {
    where.status = status
  }

  return await prisma.duo.findMany({
    where,
    include: {
      creator: {
        select: { id: true, username: true, profile: true }
      },
      rule: true,
      members: {
        include: {
          user: {
            select: { id: true, username: true, profile: true }
          }
        }
      }
    },
    orderBy: { createdAt: 'desc' }
  })
}

// Tìm Duo theo ID
const findDuoById = async (duoId) => {
  return await prisma.duo.findUnique({
    where: { id: duoId },
    include: {
      creator: {
        select: { id: true, username: true, profile: true }
      },
      rule: true,
      members: {
        include: {
          user: {
            select: { id: true, username: true, profile: true }
          }
        }
      }
    }
  })
}

// Tạo Duo mới và khởi tạo 2 thành viên
const createDuoWithMembers = async (createdBy, partnerId, ruleId, title = null, durationDays = 7, stakeCoins = 0) => {
  return await prisma.$transaction(async (tx) => {
    const duo = await tx.duo.create({
      data: {
        createdBy,
        ruleId: ruleId || null,
        title: title ? String(title).trim().slice(0, 200) : null,
        durationDays: Number.isFinite(Number(durationDays)) && Number(durationDays) > 0 ? Number(durationDays) : 7,
        stakeCoins: Number.isFinite(Number(stakeCoins)) && Number(stakeCoins) > 0 ? Math.floor(Number(stakeCoins)) : 0,
        status: 'PENDING',
        currentStreak: 0,
        longestStreak: 0
      }
    })

    // Thành viên tạo (đã ACCEPTED)
    await tx.duoMember.create({
      data: {
        duoId: duo.id,
        userId: createdBy,
        status: 'ACCEPTED'
      }
    })

    // Đối tác (ở trạng thái INVITED)
    await tx.duoMember.create({
      data: {
        duoId: duo.id,
        userId: partnerId,
        status: 'INVITED'
      }
    })

    return await tx.duo.findUnique({
      where: { id: duo.id },
      include: {
        creator: {
          select: { id: true, username: true, profile: true }
        },
        rule: true,
        members: {
          include: {
            user: {
              select: { id: true, username: true, profile: true }
            }
          }
        }
      }
    })
  })
}

// Tìm thành viên trong Duo theo duoId và userId
const findDuoMember = async (duoId, userId) => {
  return await prisma.duoMember.findUnique({
    where: {
      duoId_userId: {
        duoId,
        userId
      }
    }
  })
}

// Tìm thành viên theo memberId
const findDuoMemberById = async (memberId) => {
  return await prisma.duoMember.findUnique({
    where: { id: memberId },
    include: {
      duo: true
    }
  })
}

// Cập nhật trạng thái thành viên Duo
const updateDuoMemberStatus = async (memberId, status) => {
  return await prisma.duoMember.update({
    where: { id: memberId },
    data: { status }
  })
}

// Cập nhật trạng thái phòng Duo
const updateDuoStatus = async (duoId, status) => {
  return await prisma.duo.update({
    where: { id: duoId },
    data: { status }
  })
}

// Thêm thành viên vào Duo
const addDuoMember = async (duoId, userId, status = 'INVITED') => {
  return await prisma.duoMember.upsert({
    where: {
      duoId_userId: {
        duoId,
        userId
      }
    },
    update: { status },
    create: {
      duoId,
      userId,
      status
    }
  })
}

const createDuoProof = async ({ duoId, userId, mediaId, dayKey, caption }) => {
  return await prisma.duoChallengeProof.create({
    data: {
      scopeType: 'DUO',
      scopeId: duoId,
      userId,
      mediaId,
      dayKey,
      caption: caption || null
    },
    include: {
      media: true,
      user: { select: { id: true, username: true, profile: true } }
    }
  })
}

const findDuoProofs = async (duoId) => {
  return await prisma.duoChallengeProof.findMany({
    where: {
      scopeType: 'DUO',
      scopeId: duoId
    },
    include: {
      media: true,
      user: { select: { id: true, username: true, profile: true } }
    },
    orderBy: [{ dayKey: 'desc' }, { createdAt: 'desc' }]
  })
}

// Tìm Duo đang PENDING hoặc ACTIVE giữa đúng 2 user (bất kể ai là người tạo)
const findExistingActiveOrPendingDuo = async (userId, partnerId) => {
  return await prisma.duo.findFirst({
    where: {
      status: { in: ['PENDING', 'ACTIVE'] },
      AND: [
        { members: { some: { userId } } },
        { members: { some: { userId: partnerId } } }
      ]
    },
    include: {
      members: {
        include: {
          user: { select: { id: true, username: true, profile: true } }
        }
      }
    }
  })
}

// Cập nhật metadata.inviteStatus của các Message mời Duo
const updateDuoInviteMessagesStatus = async (duoId, inviteStatus) => {
  const messages = await prisma.message.findMany({
    where: {
      metadata: {
        path: ['duoId'],
        equals: duoId
      }
    },
    select: {
      id: true,
      metadata: true
    }
  })

  for (const msg of messages) {
    const nextMeta =
      msg.metadata && typeof msg.metadata === 'object' && !Array.isArray(msg.metadata)
        ? { ...msg.metadata, inviteStatus }
        : { duoId, inviteStatus }
    await prisma.message.update({
      where: { id: msg.id },
      data: { metadata: nextMeta }
    })
  }
}

export const duosRepository = {
  findUserDuos,
  findDuoById,
  findExistingActiveOrPendingDuo,
  createDuoWithMembers,
  findDuoMember,
  findDuoMemberById,
  updateDuoMemberStatus,
  updateDuoStatus,
  updateDuoInviteMessagesStatus,
  addDuoMember,
  createDuoProof,
  findDuoProofs
}
