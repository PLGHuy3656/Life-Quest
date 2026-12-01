// Reconciled from be_api_social messagesRepository.js; callers pass the same
// Prisma transaction that owns authorization locks and the subsequent writes.
const findMember = (conversationId, userId, db) => db.conversationMember.findUnique({
  where: {
    conversationId_userId: {
      conversationId,
      userId
    }
  },
  include: {
    conversation: {
      include: {
        members: true
      }
    }
  }
});
const findDirectConversationByKey = (directKey, db) => db.conversation.findUnique({
  where: {
    directKey
  }
});
const createDirectConversation = ({
  directKey,
  createdById,
  userIds
}, db) => db.conversation.create({
  data: {
    type: 'DIRECT',
    directKey,
    createdById,
    members: {
      create: userIds.map(userId => ({
        userId
      }))
    }
  }
});
const findMessageByClientTempId = ({
  conversationId,
  senderId,
  clientTempId
}, db) => db.message.findUnique({
  where: {
    conversationId_senderId_clientTempId: {
      conversationId,
      senderId,
      clientTempId
    }
  },
  include: {
    attachments: true
  }
});
export const messagesRepository = {
  findMember,
  findDirectConversationByKey,
  createDirectConversation,
  findMessageByClientTempId
};