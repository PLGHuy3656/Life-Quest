import prisma from '../../config/database.js'
import ApiError from '../../common/errors/ApiError.js'
import { EVENT_TYPES } from '../../common/events/eventTypes.js'
import { notificationCreated } from '../../realtime/messengerEvents.js'
import { OUTBOX_SCHEMA_VERSION, V2_DURABLE_EVENT_TYPES } from './outboxContract.js'
import { outboxRepository } from './outboxRepository.js'

const renderNotificationCopy = (eventType, payload = {}, resourceId = null) => {
  switch (eventType) {
  case EVENT_TYPES.FRIEND_REQUEST_SENT:
    return {
      type: EVENT_TYPES.FRIEND_REQUEST_SENT,
      title: 'Lời mời kết bạn mới',
      body: payload.requesterName
        ? `${payload.requesterName} đã gửi lời mời kết bạn cho bạn.`
        : 'Bạn có một lời mời kết bạn mới.',
      data: { requesterId: payload.requesterId ?? null, friendshipId: resourceId ?? payload.friendshipId ?? null, route: '/friends/requests' }
    }
  case EVENT_TYPES.FRIEND_REQUEST_ACCEPTED:
    return {
      type: EVENT_TYPES.FRIEND_REQUEST_ACCEPTED,
      title: 'Lời mời kết bạn đã được chấp nhận',
      body: payload.accepterName
        ? `${payload.accepterName} đã chấp nhận lời mời kết bạn của bạn.`
        : 'Lời mời kết bạn của bạn đã được chấp nhận.',
      data: { accepterId: payload.accepterId ?? null, friendshipId: resourceId ?? payload.friendshipId ?? null, route: '/friends' }
    }
  case EVENT_TYPES.POKE_SENT:
    return {
      type: EVENT_TYPES.POKE_SENT,
      title: 'Bạn bè vừa cổ vũ bạn!',
      body: payload.message || 'Một người bạn vừa chọc nhắc bạn giữ vững phong độ hôm nay.',
      data: { senderId: payload.senderId ?? null, pokeId: resourceId ?? payload.pokeId ?? null, route: '/friends' }
    }
  case EVENT_TYPES.POST_REACTED:
    return {
      type: EVENT_TYPES.POST_REACTED,
      title: 'Tương tác mới trên bài viết',
      body: 'Bạn bè vừa thả cảm xúc vào bài viết của bạn.',
      data: { postId: resourceId ?? payload.postId ?? null, actorId: payload.actorId ?? null, route: '/' }
    }
  case EVENT_TYPES.POST_COMMENTED:
    return {
      type: EVENT_TYPES.POST_COMMENTED,
      title: 'Bình luận mới trên bài viết',
      body: 'Bạn bè vừa bình luận vào bài viết của bạn.',
      data: { postId: resourceId ?? payload.postId ?? null, commentId: payload.commentId ?? null, route: '/' }
    }
  case EVENT_TYPES.COLLAB_INVITED:
    return {
      type: EVENT_TYPES.COLLAB_INVITED,
      title: 'Lời mời đồng hành mới',
      body: payload.activityTitle
        ? `${payload.actorName || 'Bạn bè'} mời bạn cùng tham gia "${payload.activityTitle}".`
        : 'Bạn nhận được một lời mời đồng hành hoạt động.',
      data: { collaborationId: resourceId ?? payload.collaborationId ?? null, conversationId: payload.conversationId ?? null, route: '/messages' }
    }
  case EVENT_TYPES.COLLAB_RESPONDED:
    return {
      type: EVENT_TYPES.COLLAB_RESPONDED,
      title: 'Phản hồi lời mời đồng hành',
      body: payload.status === 'ACCEPTED'
        ? `${payload.actorName || 'Bạn bè'} đã chấp nhận đồng hành cùng bạn.`
        : `${payload.actorName || 'Bạn bè'} đã phản hồi lời mời đồng hành.`,
      data: { collaborationId: resourceId ?? payload.collaborationId ?? null, status: payload.status ?? null, route: '/messages' }
    }
  case EVENT_TYPES.CHALLENGE_INVITED:
    return {
      type: EVENT_TYPES.CHALLENGE_INVITED,
      title: 'Lời mời Thách đấu mới',
      body: payload.challengeTitle
        ? `${payload.actorName || 'Bạn bè'} mời bạn tham gia thách đấu "${payload.challengeTitle}".`
        : 'Bạn nhận được lời mời tham gia thử thách mới.',
      data: { challengeId: resourceId ?? payload.challengeId ?? null, conversationId: payload.conversationId ?? null, route: '/work/habits' }
    }
  case EVENT_TYPES.CHALLENGE_COMPLETED:
    return {
      type: EVENT_TYPES.CHALLENGE_COMPLETED,
      title: 'Thách đấu đã kết thúc',
      body: payload.challengeTitle
        ? `Thách đấu "${payload.challengeTitle}" đã hoàn tất.`
        : 'Một thách đấu của bạn đã kết thúc.',
      data: { challengeId: resourceId ?? payload.challengeId ?? null, route: '/work/habits' }
    }
  case EVENT_TYPES.ACTIVITY_SHARED:
    return {
      type: EVENT_TYPES.ACTIVITY_SHARED,
      title: 'Hoạt động được chia sẻ',
      body: payload.activityTitle
        ? `${payload.senderName || 'Bạn bè'} vừa chia sẻ "${payload.activityTitle}" trong tin nhắn.`
        : 'Bạn bè vừa chia sẻ một hoạt động với bạn.',
      data: { conversationId: payload.conversationId ?? null, route: '/messages' }
    }
  case EVENT_TYPES.SOCIAL_STREAK_FORMED:
    return {
      type: EVENT_TYPES.SOCIAL_STREAK_FORMED,
      title: 'Chuỗi đồng hành bùng cháy!',
      body: `Chuỗi đồng hành đã đạt ${payload.streakCount ?? 3} ngày liên tiếp.`,
      data: { conversationId: resourceId ?? payload.conversationId ?? null, streakCount: payload.streakCount ?? null, route: '/messages' }
    }
  case 'group_quest.task_assigned':
    return {
      type: 'group_quest.task_assigned',
      title: 'Bạn được giao nhiệm vụ mới',
      body: payload.questTitle
        ? `Bạn vừa được giao nhiệm vụ "${payload.questTitle}" trong Quest nhóm "${payload.groupQuestTitle || ''}".`
        : 'Bạn vừa được giao một nhiệm vụ trong Quest nhóm.',
      data: { goalId: payload.goalId ?? resourceId ?? null, questId: payload.questId ?? null, route: payload.deepLink || '/work/quests' }
    }
  case 'group_quest.task_reassigned':
    return {
      type: 'group_quest.task_reassigned',
      title: 'Phân công nhiệm vụ đã thay đổi',
      body: payload.questTitle
        ? `Phân công nhiệm vụ "${payload.questTitle}" trong Quest nhóm đã được cập nhật.`
        : 'Phân công nhiệm vụ trong Quest nhóm đã thay đổi.',
      data: { goalId: payload.goalId ?? resourceId ?? null, questId: payload.questId ?? null, route: payload.deepLink || '/work/quests' }
    }
  case 'group_quest.task_unassigned':
    return {
      type: 'group_quest.task_unassigned',
      title: 'Gỡ phân công nhiệm vụ',
      body: payload.questTitle
        ? `Bạn đã được gỡ khỏi nhiệm vụ "${payload.questTitle}" trong Quest nhóm.`
        : 'Một nhiệm vụ trong Quest nhóm đã được gỡ phân công.',
      data: { goalId: payload.goalId ?? resourceId ?? null, questId: payload.questId ?? null, route: payload.deepLink || '/work/quests' }
    }
  case 'group_quest.deadline_changed':
    return {
      type: 'group_quest.deadline_changed',
      title: 'Hạn chót nhiệm vụ thay đổi',
      body: payload.questTitle
        ? `Hạn chót của nhiệm vụ "${payload.questTitle}" vừa được cập nhật.`
        : 'Hạn chót một nhiệm vụ được giao cho bạn vừa thay đổi.',
      data: { goalId: payload.goalId ?? resourceId ?? null, questId: payload.questId ?? null, route: payload.deepLink || '/work/quests' }
    }
  case 'group_quest.role_changed':
    return {
      type: 'group_quest.role_changed',
      title: 'Vai trò trong Quest nhóm thay đổi',
      body: payload.role === 'MANAGER'
        ? `Bạn vừa được cấp quyền Quản lý (MANAGER) trong Quest nhóm "${payload.groupQuestTitle || ''}".`
        : `Vai trò của bạn trong Quest nhóm "${payload.groupQuestTitle || ''}" đã đổi thành Thành viên (MEMBER).`,
      data: { goalId: payload.goalId ?? resourceId ?? null, role: payload.role ?? null, route: payload.deepLink || '/work/quests' }
    }
  case 'group_quest.ownership_transferred':
    return {
      type: 'group_quest.ownership_transferred',
      title: 'Bạn là Chủ Quest nhóm mới',
      body: payload.groupQuestTitle
        ? `Quyền sở hữu Quest nhóm "${payload.groupQuestTitle}" vừa được chuyển cho bạn.`
        : 'Quyền sở hữu một Quest nhóm vừa được chuyển cho bạn.',
      data: { goalId: payload.goalId ?? resourceId ?? null, route: payload.deepLink || '/work/quests' }
    }
  case EVENT_TYPES.SOCIAL_STREAK_LOST:
    return {
      type: EVENT_TYPES.SOCIAL_STREAK_LOST,
      title: 'Chuỗi đồng hành bị gián đoạn',
      body: 'Chuỗi đồng hành đã bị reset. Cùng bắt đầu lại hôm nay nhé!',
      data: { conversationId: resourceId ?? payload.conversationId ?? null, route: '/messages' }
    }
  case EVENT_TYPES.ALBUM_SHARED:
    return {
      type: EVENT_TYPES.ALBUM_SHARED,
      title: 'Album kỷ niệm mới từ bạn bè',
      body: payload.albumTitle
        ? `${payload.ownerName || 'Bạn bè'} đã chia sẻ album "${payload.albumTitle}".`
        : 'Bạn bè vừa chia sẻ một album kỷ niệm.',
      data: { albumId: resourceId ?? payload.albumId ?? null, ownerId: payload.ownerId ?? null, route: payload.ownerId ? `/profile/${payload.ownerId}` : '/album' }
    }
  case EVENT_TYPES.MOMENT_SHARED:
    return {
      type: EVENT_TYPES.MOMENT_SHARED,
      title: 'Khoảnh khắc mới từ bạn bè',
      body: payload.authorName
        ? `${payload.authorName} vừa chia sẻ một Moment mới.`
        : 'Bạn bè vừa chia sẻ một Moment mới.',
      data: { momentId: resourceId ?? payload.momentId ?? null, authorId: payload.authorId ?? null, route: payload.authorId ? `/profile/${payload.authorId}` : '/' }
    }
  case EVENT_TYPES.ACHIEVEMENT_UNLOCKED:
    return {
      type: EVENT_TYPES.ACHIEVEMENT_UNLOCKED,
      title: 'Mở khóa huy hiệu mới!',
      body: payload.achievementName
        ? `Chúc mừng! Bạn vừa mở khóa huy hiệu "${payload.achievementName}".`
        : 'Chúc mừng! Bạn vừa mở khóa một huy hiệu mới.',
      data: { achievementCode: payload.achievementCode ?? resourceId ?? null, route: '/profile' }
    }
  case EVENT_TYPES.HEART_LOST:
    return {
      type: EVENT_TYPES.HEART_LOST,
      title: 'Mất 1 Trái tim',
      body: `Bạn còn ${payload.balanceAfter ?? 0}/${payload.maxBalance ?? 3} Trái tim do bỏ lỡ ngày bắt buộc liên tiếp.`,
      data: { balanceAfter: payload.balanceAfter ?? null, route: '/shop' }
    }
  case EVENT_TYPES.HEART_RECOVERED_DISCIPLINE:
    return {
      type: EVENT_TYPES.HEART_RECOVERED_DISCIPLINE,
      title: 'Hồi phục +1 Trái tim nhờ kỷ luật!',
      body: `Tuyệt vời! 3 ngày kỷ luật liên tiếp giúp bạn hồi lên ${payload.balanceAfter ?? 3}/${payload.maxBalance ?? 3} Trái tim.`,
      data: { balanceAfter: payload.balanceAfter ?? null, route: '/shop' }
    }
  case EVENT_TYPES.HEART_RECOVERED_NATURAL:
    return {
      type: EVENT_TYPES.HEART_RECOVERED_NATURAL,
      title: 'Hồi phục +1 Trái tim tự nhiên',
      body: `Trái tim của bạn đã tự hồi lên ${payload.balanceAfter ?? 3}/${payload.maxBalance ?? 3}.`,
      data: { balanceAfter: payload.balanceAfter ?? null, route: '/shop' }
    }
  case EVENT_TYPES.HEART_RECOVERED_COIN:
    return {
      type: EVENT_TYPES.HEART_RECOVERED_COIN,
      title: 'Đã hồi phục +1 Trái tim bằng Xu',
      body: `Bạn đã dùng 100 Xu để hồi lên ${payload.balanceAfter ?? 3}/${payload.maxBalance ?? 3} Trái tim.`,
      data: { balanceAfter: payload.balanceAfter ?? null, route: '/shop' }
    }
  default:
    return null
  }
}

const isBlockedBetween = async (userA, userB) => {
  if (!userA || !userB || userA === userB) return false
  const block = await prisma.friendship.findFirst({
    where: {
      status: 'BLOCKED',
      OR: [
        { requesterId: userA, receiverId: userB },
        { requesterId: userB, receiverId: userA }
      ]
    },
    select: { id: true }
  })
  return Boolean(block)
}

const isAcceptedFriend = async (userA, userB) => {
  if (!userA || !userB || userA === userB) return false
  const fr = await prisma.friendship.findFirst({
    where: {
      status: 'ACCEPTED',
      OR: [
        { requesterId: userA, receiverId: userB },
        { requesterId: userB, receiverId: userA }
      ]
    },
    select: { id: true }
  })
  return Boolean(fr)
}

const revalidateResourceAndRecipient = async ({ eventType, actorId, recipientId, resourceId }) => {
  if (actorId && recipientId && actorId !== recipientId) {
    if (await isBlockedBetween(actorId, recipientId)) {
      return { allowed: false, reason: 'RECIPIENT_BLOCKED' }
    }
  }

  if (eventType === EVENT_TYPES.ALBUM_SHARED && resourceId) {
    const album = await prisma.album.findUnique({
      where: { id: resourceId },
      select: { id: true, userId: true, visibility: true }
    })
    if (!album || album.visibility !== 'FRIENDS') {
      return { allowed: false, reason: 'ALBUM_NOT_SHARED' }
    }
    if (album.userId !== recipientId && !(await isAcceptedFriend(album.userId, recipientId))) {
      return { allowed: false, reason: 'NOT_FRIENDS_WITH_ALBUM_OWNER' }
    }
  }

  if (eventType === EVENT_TYPES.MOMENT_SHARED && resourceId) {
    const moment = await prisma.moment.findUnique({
      where: { id: resourceId },
      select: { id: true, userId: true, visibility: true, deletedAt: true }
    })
    if (!moment || moment.deletedAt || moment.visibility !== 'FRIENDS') {
      return { allowed: false, reason: 'MOMENT_NOT_SHARED' }
    }
    if (moment.userId !== recipientId && !(await isAcceptedFriend(moment.userId, recipientId))) {
      return { allowed: false, reason: 'NOT_FRIENDS_WITH_MOMENT_OWNER' }
    }
  }

  return { allowed: true }
}

export const ingestNotificationEvent = async (envelope) => {
  if (!envelope || typeof envelope !== 'object') {
    throw new ApiError(400, 'Invalid event envelope', 'SCHEMA_INVALID')
  }

  const { eventId, eventType, schemaVersion, actorId = null, audienceUserIds, resourceId = null, payload = {} } = envelope

  if (typeof eventId !== 'string' || eventId.trim().length < 8) {
    throw new ApiError(400, 'Missing or invalid eventId', 'SCHEMA_INVALID')
  }

  if (Number(schemaVersion) !== OUTBOX_SCHEMA_VERSION) {
    throw new ApiError(422, `Unsupported schemaVersion: ${schemaVersion}`, 'UNSUPPORTED_VERSION')
  }

  if (typeof eventType !== 'string' || !V2_DURABLE_EVENT_TYPES.has(eventType)) {
    throw new ApiError(422, `Unsupported eventType: ${eventType}`, 'UNSUPPORTED_EVENT_TYPE')
  }

  if (!Array.isArray(audienceUserIds) || audienceUserIds.length === 0) {
    throw new ApiError(400, 'audienceUserIds must be a non-empty array', 'SCHEMA_INVALID')
  }

  const copy = renderNotificationCopy(eventType, payload, resourceId)
  if (!copy) {
    throw new ApiError(422, `No notification template for ${eventType}`, 'UNSUPPORTED_EVENT_TYPE')
  }

  const uniqueRecipients = Array.from(
    new Set(audienceUserIds.filter((id) => typeof id === 'string' && id.trim().length > 0))
  )

  const createdNotifications = []
  let duplicateCount = 0
  let suppressedCount = 0

  for (const recipientId of uniqueRecipients) {
    const recipient = await prisma.user.findUnique({
      where: { id: recipientId },
      select: { id: true, settings: { select: { notificationEnabled: true } } }
    })
    if (!recipient) {
      suppressedCount += 1
      continue
    }
    if (recipient.settings && recipient.settings.notificationEnabled === false) {
      suppressedCount += 1
      continue
    }

    const authz = await revalidateResourceAndRecipient({
      eventType,
      actorId,
      recipientId,
      resourceId
    })
    if (!authz.allowed) {
      suppressedCount += 1
      continue
    }

    try {
      const notif = await prisma.notification.create({
        data: {
          userId: recipientId,
          type: copy.type,
          title: copy.title,
          body: copy.body,
          data: { ...(copy.data || {}), eventId },
          eventId,
          deliveryVersion: 'V2'
        }
      })
      createdNotifications.push(notif)
    } catch (err) {
      if (err?.code === 'P2002') {
        duplicateCount += 1
      } else {
        throw err
      }
    }
  }

  await outboxRepository.markDelivered(eventId, new Date()).catch(() => {})

  for (const notif of createdNotifications) {
    notificationCreated(notif.userId, {
      id: notif.id,
      eventId: notif.eventId,
      type: notif.type,
      title: notif.title,
      body: notif.body,
      data: notif.data,
      createdAt: notif.createdAt
    })
  }

  return {
    eventId,
    eventType,
    materializedCount: createdNotifications.length,
    duplicateCount,
    suppressedCount,
    idempotentDuplicate: createdNotifications.length === 0 && duplicateCount > 0
  }
}

export const notificationV2Service = {
  ingestNotificationEvent
}
