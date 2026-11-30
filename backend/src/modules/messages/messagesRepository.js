import prisma from '../../config/database.js'
import { mediaStorageAdapter } from '../media/mediaStorageAdapter.js'

const USER_PUBLIC_SELECT = {
  id: true,
  username: true,
  profile: {
    select: {
      displayName: true,
      title: true
    }
  }
}

const formatMessage = (msg) => {
  if (!msg) return null
  return {
    ...msg,
    attachments: Array.isArray(msg.attachments)
      ? msg.attachments.map((att) => ({
        id: att.id,
        mediaId: att.mediaId,
        media: att.media ? mediaStorageAdapter.formatMedia(att.media) : null
      }))
      : []
  }
}

const findUserById = async (userId) => {
  return await prisma.user.findUnique({
    where: { id: userId },
    select: USER_PUBLIC_SELECT
  })
}

const findUserConversationIds = async (userId) => {
  const memberships = await prisma.conversationMember.findMany({
    where: { userId },
    select: { conversationId: true }
  })
  return memberships.map((m) => m.conversationId)
}

const findMember = async (conversationId, userId) => {
  return await prisma.conversationMember.findUnique({
    where: {
      conversationId_userId: {
        conversationId,
        userId
      }
    }
  })
}

const findConversationById = async (conversationId) => {
  return await prisma.conversation.findUnique({
    where: { id: conversationId },
    include: {
      members: {
        include: {
          user: { select: USER_PUBLIC_SELECT }
        }
      }
    }
  })
}

const findDirectConversationByKey = async (directKey) => {
  return await prisma.conversation.findUnique({
    where: { directKey },
    include: {
      members: {
        include: {
          user: { select: USER_PUBLIC_SELECT }
        }
      }
    }
  })
}

const createDirectConversation = async ({ directKey, createdById, userAId, userBId }) => {
  return await prisma.conversation.create({
    data: {
      type: 'DIRECT',
      directKey,
      createdById,
      members: {
        create: [
          { userId: userAId, role: userAId === createdById ? 'OWNER' : 'MEMBER' },
          { userId: userBId, role: userBId === createdById ? 'OWNER' : 'MEMBER' }
        ]
      }
    },
    include: {
      members: {
        include: {
          user: { select: USER_PUBLIC_SELECT }
        }
      }
    }
  })
}

const createGroupConversation = async ({ name, avatarUrl, createdById, memberIds }) => {
  const uniqueOtherIds = [...new Set(memberIds.filter((id) => id !== createdById))]
  const membersData = [
    { userId: createdById, role: 'OWNER' },
    ...uniqueOtherIds.map((id) => ({ userId: id, role: 'MEMBER' }))
  ]

  return await prisma.conversation.create({
    data: {
      type: 'GROUP',
      name,
      avatarUrl: avatarUrl || null,
      createdById,
      members: {
        create: membersData
      }
    },
    include: {
      members: {
        include: {
          user: { select: USER_PUBLIC_SELECT }
        }
      }
    }
  })
}

const findUserConversations = async (userId) => {
  const conversations = await prisma.conversation.findMany({
    where: {
      members: {
        some: { userId }
      }
    },
    include: {
      members: {
        include: {
          user: { select: USER_PUBLIC_SELECT }
        }
      },
      messages: {
        where: { deletedAt: null },
        orderBy: { createdAt: 'desc' },
        take: 1,
        include: {
          sender: { select: USER_PUBLIC_SELECT },
          attachments: {
            include: { media: true }
          }
        }
      }
    },
    orderBy: [
      { lastMessageAt: 'desc' },
      { updatedAt: 'desc' }
    ]
  })

  const enriched = await Promise.all(
    conversations.map(async (conv) => {
      const myMembership = conv.members.find((m) => m.userId === userId)
      let unreadCount = 0

      if (myMembership?.lastReadMessageId) {
        const lastReadMsg = await prisma.message.findUnique({
          where: { id: myMembership.lastReadMessageId },
          select: { createdAt: true }
        })
        if (lastReadMsg) {
          unreadCount = await prisma.message.count({
            where: {
              conversationId: conv.id,
              deletedAt: null,
              senderId: { not: userId },
              createdAt: { gt: lastReadMsg.createdAt }
            }
          })
        }
      } else {
        unreadCount = await prisma.message.count({
          where: {
            conversationId: conv.id,
            deletedAt: null,
            senderId: { not: userId }
          }
        })
      }

      const lastMessage = conv.messages?.[0] ? formatMessage(conv.messages[0]) : null
      const rest = { ...conv }
      delete rest.messages

      return {
        ...rest,
        lastMessage,
        unreadCount
      }
    })
  )

  enriched.sort((a, b) => {
    const tA = new Date(a.lastMessageAt || a.updatedAt).getTime()
    const tB = new Date(b.lastMessageAt || b.updatedAt).getTime()
    return tB - tA
  })

  return enriched
}

const findMessagesByCursor = async (conversationId, { cursor, limit = 20 }) => {
  const take = Number(limit) || 20
  const queryOptions = {
    where: {
      conversationId,
      deletedAt: null
    },
    take: take + 1,
    orderBy: { createdAt: 'desc' },
    include: {
      sender: { select: USER_PUBLIC_SELECT },
      attachments: {
        include: { media: true }
      }
    }
  }

  if (cursor) {
    queryOptions.cursor = { id: cursor }
    queryOptions.skip = 1
  }

  const rows = await prisma.message.findMany(queryOptions)
  const hasMore = rows.length > take
  const items = hasMore ? rows.slice(0, take) : rows
  const nextCursor = hasMore && items.length > 0 ? items[items.length - 1].id : null

  return {
    messages: items.map(formatMessage),
    pagination: {
      nextCursor,
      hasMore,
      limit: take
    }
  }
}

const createMessage = async ({ conversationId, senderId, type = 'TEXT', content = null, metadata = null, clientTempId = null, mediaIds = [] }) => {
  const created = await prisma.$transaction(async (tx) => {
    const msg = await tx.message.create({
      data: {
        conversationId,
        senderId,
        type,
        content,
        metadata: metadata ?? undefined,
        clientTempId: clientTempId || null,
        ...(mediaIds && mediaIds.length > 0
          ? {
            attachments: {
              create: mediaIds.map((mediaId) => ({ mediaId }))
            }
          }
          : {})
      },
      include: {
        sender: { select: USER_PUBLIC_SELECT },
        attachments: {
          include: { media: true }
        }
      }
    })

    await tx.conversation.update({
      where: { id: conversationId },
      data: { lastMessageAt: msg.createdAt }
    })

    return msg
  })

  return formatMessage(created)
}

const findLatestMessageId = async (conversationId) => {
  const msg = await prisma.message.findFirst({
    where: { conversationId, deletedAt: null },
    orderBy: { createdAt: 'desc' },
    select: { id: true }
  })
  return msg?.id || null
}

const markConversationRead = async (conversationId, userId, lastReadMessageId) => {
  return await prisma.conversationMember.update({
    where: {
      conversationId_userId: {
        conversationId,
        userId
      }
    },
    data: {
      lastReadMessageId
    }
  })
}

const deleteGroupConversation = async (conversationId) => {
  return await prisma.$transaction(async (tx) => {
    const members = await tx.conversationMember.findMany({
      where: { conversationId },
      select: { userId: true }
    })
    const memberIds = members.map((m) => m.userId)

    await tx.messageAttachment.deleteMany({
      where: {
        message: { conversationId }
      }
    })
    await tx.message.deleteMany({
      where: { conversationId }
    })
    await tx.conversationMember.deleteMany({
      where: { conversationId }
    })
    await tx.conversation.delete({
      where: { id: conversationId }
    })

    return memberIds
  })
}

const removeConversationMember = async (conversationId, userId) => {
  return await prisma.conversationMember.delete({
    where: {
      conversationId_userId: {
        conversationId,
        userId
      }
    }
  })
}

export const messagesRepository = {
  findUserById,
  findUserConversationIds,
  findMember,
  findConversationById,
  findDirectConversationByKey,
  createDirectConversation,
  createGroupConversation,
  deleteGroupConversation,
  removeConversationMember,
  findUserConversations,
  findMessagesByCursor,
  createMessage,
  findLatestMessageId,
  markConversationRead
}
