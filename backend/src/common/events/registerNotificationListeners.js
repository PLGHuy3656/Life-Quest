import { eventBus } from './eventBus.js'
import { EVENT_TYPES } from './eventTypes.js'
import { notificationsService } from '../../modules/notifications/notificationsService.js'
import { isOutboxV2Enabled, V2_DURABLE_EVENT_TYPES } from '../../modules/outbox/outboxContract.js'

let isRegistered = false

const safeNotify = async (userId, payload) => {
  if (isOutboxV2Enabled() && payload?.type && V2_DURABLE_EVENT_TYPES.has(payload.type)) {
    return
  }
  try {
    await notificationsService.notifyUser(userId, payload)
  } catch (error) {
    // Isolate subscriber failure from main business flow while preserving observability
    // eslint-disable-next-line no-console
    console.error(`[EventBus] Failed to dispatch notification (${payload?.type}):`, error?.message || error)
  }
}

export const registerNotificationListeners = () => {
  if (isRegistered) return
  isRegistered = true

  // 1. Lời mời kết bạn
  eventBus.on(EVENT_TYPES.FRIEND_REQUEST_SENT, async ({ requesterId, receiverId, friendshipId }) => {
    await safeNotify(receiverId, {
      type: EVENT_TYPES.FRIEND_REQUEST_SENT,
      title: 'Lời mời kết bạn mới',
      body: 'Bạn vừa nhận được một lời mời kết bạn mới.',
      data: { requesterId, friendshipId }
    })
  })

  // 2. Chấp nhận lời mời kết bạn
  eventBus.on(EVENT_TYPES.FRIEND_REQUEST_ACCEPTED, async ({ requesterId, receiverId, friendshipId }) => {
    await safeNotify(requesterId, {
      type: EVENT_TYPES.FRIEND_REQUEST_ACCEPTED,
      title: 'Lời mời kết bạn được chấp nhận',
      body: 'Lời mời kết bạn của bạn đã được chấp nhận!',
      data: { receiverId, friendshipId }
    })
  })

  // 3. Poke nhắc nhở
  eventBus.on(EVENT_TYPES.POKE_SENT, async ({ senderId, receiverId, pokeId }) => {
    await safeNotify(receiverId, {
      type: EVENT_TYPES.POKE_SENT,
      title: 'Bạn bè vừa chọc (Poke) bạn!',
      body: 'Một người bạn đang nhắc bạn hoàn thành nhiệm vụ hôm nay đấy!',
      data: { senderId, pokeId }
    })
  })

  // 4. Reaction bài viết
  eventBus.on(EVENT_TYPES.POST_REACTED, async ({ postId, postOwnerId, actorId, reactionType }) => {
    if (!postOwnerId || postOwnerId === actorId) return
    await safeNotify(postOwnerId, {
      type: EVENT_TYPES.POST_REACTED,
      title: 'Tương tác mới trên bài viết',
      body: `Ai đó vừa thả cảm xúc ${reactionType} vào bài viết của bạn.`,
      data: { postId, actorId, reactionType }
    })
  })

  // 5. Bình luận bài viết
  eventBus.on(EVENT_TYPES.POST_COMMENTED, async ({ postId, postOwnerId, actorId, commentId }) => {
    if (!postOwnerId || postOwnerId === actorId) return
    await safeNotify(postOwnerId, {
      type: EVENT_TYPES.POST_COMMENTED,
      title: 'Bình luận mới',
      body: 'Có người vừa bình luận vào bài viết của bạn.',
      data: { postId, actorId, commentId }
    })
  })

  // 6. Lời mời Duo
  eventBus.on(EVENT_TYPES.DUO_INVITED, async ({ duoId, inviterId, partnerId }) => {
    await safeNotify(partnerId, {
      type: EVENT_TYPES.DUO_INVITED,
      title: 'Lời mời đồng hành Duo',
      body: 'Bạn vừa được mời tham gia một cặp đôi đồng hành (Duo)!',
      data: { duoId, inviterId }
    })
  })

  // 7. Chấp nhận lời mời Duo
  eventBus.on(EVENT_TYPES.DUO_ACCEPTED, async ({ duoId, creatorId, partnerId }) => {
    if (!creatorId || creatorId === partnerId) return
    await safeNotify(creatorId, {
      type: EVENT_TYPES.DUO_ACCEPTED,
      title: 'Lời mời Duo đã được chấp nhận',
      body: 'Đối tác đã chấp nhận lời mời Duo! Cùng nhau giữ chuỗi nhé.',
      data: { duoId, partnerId }
    })
  })

  // 8. Mất chuỗi Duo
  eventBus.on(EVENT_TYPES.DUO_STREAK_LOST, async ({ duoId, userId, previousStreak }) => {
    await safeNotify(userId, {
      type: EVENT_TYPES.DUO_STREAK_LOST,
      title: 'Chuỗi Duo đã bị gián đoạn',
      body: `Chuỗi đồng hành ${previousStreak} ngày của Duo vừa bị đặt lại về 0.`,
      data: { duoId, previousStreak }
    })
  })

  // 9. Đạt mốc Streak
  eventBus.on(EVENT_TYPES.STREAK_MILESTONE, async ({ userId, streakId, ruleId, currentCount }) => {
    await safeNotify(userId, {
      type: EVENT_TYPES.STREAK_MILESTONE,
      title: `Chúc mừng đạt mốc ${currentCount} ngày liên tiếp!`,
      body: `Tuyệt vời! Bạn đã duy trì chuỗi ${currentCount} ngày liên tục.`,
      data: { streakId, ruleId, currentCount }
    })
  })

  // 10. Nguy cơ mất chuỗi buổi tối
  eventBus.on(EVENT_TYPES.STREAK_AT_RISK, async ({ userId, streakId, ruleId, currentCount, dedupeSince }) => {
    await safeNotify(userId, {
      type: EVENT_TYPES.STREAK_AT_RISK,
      title: 'Chuỗi của bạn đang có nguy cơ bị đứt!',
      body: `Hoàn thành nhiệm vụ ngay hôm nay để bảo vệ chuỗi ${currentCount} ngày của bạn.`,
      data: { streakId, ruleId, currentCount },
      dedupeSince
    })
  })

  // 11. Tự động tiêu thụ Streak Freeze
  eventBus.on(EVENT_TYPES.STREAK_FROZEN, async ({ userId, streakId, ruleId, currentCount }) => {
    await safeNotify(userId, {
      type: EVENT_TYPES.STREAK_FROZEN,
      title: 'Đã kích hoạt Streak Freeze!',
      body: `Hệ thống đã tự động dùng 1 Streak Freeze để bảo vệ chuỗi ${currentCount} ngày của bạn.`,
      data: { streakId, ruleId, currentCount }
    })
  })

  // 12. Mất chuỗi cuối ngày
  eventBus.on(EVENT_TYPES.STREAK_LOST, async ({ userId, streakId, ruleId, previousCount }) => {
    await safeNotify(userId, {
      type: EVENT_TYPES.STREAK_LOST,
      title: 'Chuỗi ngày liên tiếp đã kết thúc',
      body: `Chuỗi ${previousCount} ngày của bạn vừa bị đặt lại về 0. Hãy bắt đầu lại hôm nay nhé!`,
      data: { streakId, ruleId, previousCount }
    })
  })

  // 13. Lời mời Challenge (hỗ trợ cả Challenge cũ và Thách đấu nhóm INT-01I)
  eventBus.on(EVENT_TYPES.CHALLENGE_INVITED, async ({ challengeId, challengeName, title, inviterId, creatorId, targetUserId, inviteeIds, conversationId }) => {
    const label = title || challengeName || 'Thách đấu mới'
    const targets = Array.isArray(inviteeIds) && inviteeIds.length > 0 ? inviteeIds : (targetUserId ? [targetUserId] : [])
    for (const uid of targets) {
      await safeNotify(uid, {
        type: EVENT_TYPES.CHALLENGE_INVITED,
        title: 'Lời mời Thách đấu nhóm',
        body: `Bạn vừa được mời tham gia "${label}" (không đặt cược Xu).`,
        data: { challengeId, inviterId: inviterId || creatorId, conversationId, route: '/work?tab=collab' }
      })
    }
  })

  // 14. Hoàn thành Challenge & nhận thưởng
  eventBus.on(EVENT_TYPES.CHALLENGE_COMPLETED, async ({ challengeId, challengeName, userId, rank, rewardXp, rewardCoin, conversationId, outcome }) => {
    if (!userId) return
    await safeNotify(userId, {
      type: EVENT_TYPES.CHALLENGE_COMPLETED,
      title: `Hoàn thành thử thách "${challengeName || 'Thách đấu'}"!`,
      body: typeof rewardXp === 'number'
        ? `Bạn đạt hạng #${rank} và nhận được ${rewardXp} XP, ${rewardCoin} Coin.`
        : `Thách đấu đã kết thúc (${outcome || 'COMPLETED'}).`,
      data: { challengeId, rank, rewardXp, rewardCoin, conversationId, route: '/work?tab=collab' }
    })
  })

  // 15. Chia sẻ hoạt động vào Messenger (INT-01I / B-UAT-07)
  eventBus.on(EVENT_TYPES.ACTIVITY_SHARED, async ({ conversationId, senderId, recipientIds, title, messageId, refType }) => {
    if (!Array.isArray(recipientIds) || recipientIds.length === 0) return
    for (const uid of recipientIds) {
      if (!uid || uid === senderId) continue
      await safeNotify(uid, {
        type: EVENT_TYPES.ACTIVITY_SHARED,
        title: 'Hoạt động mới được chia sẻ',
        body: title || 'Một người bạn vừa chia sẻ hoạt động vào cuộc trò chuyện.',
        data: { conversationId, senderId, messageId, refType, route: `/messages?conv=${conversationId}` }
      })
    }
  })

  // 16. Lời mời Đồng hành / Quest nhóm (INT-01I / B-UAT-07)
  eventBus.on(EVENT_TYPES.COLLAB_INVITED, async ({ collaborationId, groupQuestId, conversationId, ownerId, title, inviteeIds }) => {
    if (!Array.isArray(inviteeIds) || inviteeIds.length === 0) return
    for (const uid of inviteeIds) {
      if (!uid || uid === ownerId) continue
      await safeNotify(uid, {
        type: EVENT_TYPES.COLLAB_INVITED,
        title: groupQuestId ? 'Lời mời Quest nhóm mới' : 'Lời mời Đồng hành mới',
        body: `Bạn vừa được mời cùng thực hiện "${title || 'hoạt động mới'}".`,
        data: { collaborationId, groupQuestId, conversationId, ownerId, route: '/work?tab=collab' }
      })
    }
  })

  // 17. Phản hồi lời mời Đồng hành (INT-01I / B-UAT-07)
  eventBus.on(EVENT_TYPES.COLLAB_RESPONDED, async ({ collaborationId, conversationId, ownerId, title, userId, status }) => {
    if (!ownerId || ownerId === userId) return
    const accepted = status === 'ACCEPTED'
    await safeNotify(ownerId, {
      type: EVENT_TYPES.COLLAB_RESPONDED,
      title: accepted ? 'Lời mời Đồng hành được chấp nhận' : 'Lời mời Đồng hành bị từ chối',
      body: accepted
        ? `Người bạn đã chấp nhận cùng đồng hành "${title || 'hoạt động'}".`
        : `Người bạn đã từ chối lời mời "${title || 'hoạt động'}".`,
      data: { collaborationId, conversationId, userId, status, route: '/work?tab=collab' }
    })
  })

  // 18. Lời mời Thách đấu Duo (0 Xu) (INT-01I / B-UAT-07)
  eventBus.on(EVENT_TYPES.DUO_CREATED, async ({ challengeId, conversationId, creatorId, title, inviteeIds }) => {
    if (!Array.isArray(inviteeIds) || inviteeIds.length === 0) return
    for (const uid of inviteeIds) {
      if (!uid || uid === creatorId) continue
      await safeNotify(uid, {
        type: EVENT_TYPES.DUO_CREATED,
        title: 'Lời mời Thách đấu Duo mới',
        body: `Bạn vừa được mời Thách đấu Duo "${title || 'Thử thách 1v1'}" (0 Xu).`,
        data: { challengeId, conversationId, creatorId, route: '/work?tab=collab' }
      })
    }
  })

  // 19. Thách đấu Duo / Nhóm đã bắt đầu (INT-01I / B-UAT-07)
  eventBus.on(EVENT_TYPES.DUO_STARTED, async ({ challengeId, conversationId, creatorId, actorId, title }) => {
    if (!creatorId || creatorId === actorId) return
    await safeNotify(creatorId, {
      type: EVENT_TYPES.DUO_STARTED,
      title: 'Thách đấu đã chính thức bắt đầu!',
      body: `Lời mời "${title || 'Thách đấu'}" đã được chấp nhận. Xem tiến độ ngay trong Công việc.`,
      data: { challengeId, conversationId, actorId, route: '/work?tab=collab' }
    })
  })

  // 20. Chuỗi đồng hành xã hội hình thành / mất chuỗi (INT-01I / B-UAT-07)
  eventBus.on(EVENT_TYPES.SOCIAL_STREAK_FORMED, async ({ conversationId, memberUserIds, currentStreak }) => {
    if (!Array.isArray(memberUserIds)) return
    for (const uid of memberUserIds) {
      await safeNotify(uid, {
        type: EVENT_TYPES.SOCIAL_STREAK_FORMED,
        title: `Chuỗi đồng hành ${currentStreak || 3} ngày đã hình thành!`,
        body: 'Chúc mừng! Hội thoại của bạn đã chính thức đạt Chuỗi đồng hành 3 ngày liên tiếp.',
        data: { conversationId, currentStreak, route: `/messages?conv=${conversationId}` }
      })
    }
  })

  eventBus.on(EVENT_TYPES.SOCIAL_STREAK_LOST, async ({ conversationId, memberUserIds, previousStreak }) => {
    if (!Array.isArray(memberUserIds)) return
    for (const uid of memberUserIds) {
      await safeNotify(uid, {
        type: EVENT_TYPES.SOCIAL_STREAK_LOST,
        title: 'Chuỗi đồng hành đã bị gián đoạn',
        body: `Chuỗi đồng hành ${previousStreak || 0} ngày đã đặt lại về 0 (không trừ Trái tim/Xu).`,
        data: { conversationId, previousStreak, route: `/messages?conv=${conversationId}` }
      })
    }
  })

  // 21. Chia sẻ Album với bạn bè (INT-01G)
  eventBus.on(EVENT_TYPES.ALBUM_SHARED, async ({ albumId, ownerId, ownerName, title, friendUserIds }) => {
    if (!Array.isArray(friendUserIds) || friendUserIds.length === 0) return
    for (const uid of friendUserIds) {
      if (!uid || uid === ownerId) continue
      await safeNotify(uid, {
        type: EVENT_TYPES.ALBUM_SHARED,
        title: 'Bạn bè vừa chia sẻ Album mới',
        body: `${ownerName || 'Một người bạn'} đã chia sẻ album "${title || 'Kỷ niệm'}" với bạn bè.`,
        data: { albumId, ownerId, route: `/profile/${ownerId}` }
      })
    }
  })

  // 22. Chia sẻ Moment mới tới bạn bè (INT-01G)
  eventBus.on(EVENT_TYPES.MOMENT_SHARED, async ({ momentId, authorId, authorName, caption, friendUserIds }) => {
    if (!Array.isArray(friendUserIds) || friendUserIds.length === 0) return
    for (const uid of friendUserIds) {
      if (!uid || uid === authorId) continue
      await safeNotify(uid, {
        type: EVENT_TYPES.MOMENT_SHARED,
        title: `${authorName || 'Bạn bè'} vừa gửi một Moment mới`,
        body: caption ? `"${caption}"` : 'Hãy mở Hồ sơ hoặc Trang chủ để xem khoảnh khắc mới nhé!',
        data: { momentId, authorId, route: `/profile/${authorId}` }
      })
    }
  })

  // 23. Mở khóa thành tựu (INT-01H)
  eventBus.on(EVENT_TYPES.ACHIEVEMENT_UNLOCKED, async ({ userId, achievementId, code, name }) => {
    if (!userId) return
    await safeNotify(userId, {
      type: EVENT_TYPES.ACHIEVEMENT_UNLOCKED,
      title: `Mở khóa thành tựu: ${name || 'Huy hiệu mới'}!`,
      body: 'Bạn vừa đạt một cột mốc mới dựa trên hoạt động thực tế trong LifeQuest.',
      data: { achievementId, code, route: '/profile' }
    })
  })

  // 24. Hồi phục Trái tim (INT-01H.1)
  eventBus.on(EVENT_TYPES.HEART_RECOVERED_DISCIPLINE, async ({ userId, balanceAfter, businessDate }) => {
    if (!userId) return
    await safeNotify(userId, {
      type: EVENT_TYPES.HEART_RECOVERED_DISCIPLINE,
      title: 'Hồi phục +1 Trái tim từ Kỷ luật!',
      body: `Bạn đã hoàn thành 3 ngày kỷ luật liên tiếp và hiện có ${balanceAfter} Trái tim.`,
      data: { balanceAfter, businessDate, route: '/shop' }
    })
  })

  eventBus.on(EVENT_TYPES.HEART_RECOVERED_NATURAL, async ({ userId, balanceAfter }) => {
    if (!userId) return
    await safeNotify(userId, {
      type: EVENT_TYPES.HEART_RECOVERED_NATURAL,
      title: 'Hồi phục +1 Trái tim tự nhiên',
      body: `Sau 72 giờ nghỉ ngơi, bạn đã hồi phục +1 Trái tim (hiện có ${balanceAfter}).`,
      data: { balanceAfter, route: '/shop' }
    })
  })

  eventBus.on(EVENT_TYPES.HEART_RECOVERED_COIN, async ({ userId, balanceAfter, newCoinBalance }) => {
    if (!userId) return
    await safeNotify(userId, {
      type: EVENT_TYPES.HEART_RECOVERED_COIN,
      title: 'Đã mua +1 Trái tim bằng 100 Xu',
      body: `Bạn hiện có ${balanceAfter} Trái tim (số dư còn ${newCoinBalance} Xu).`,
      data: { balanceAfter, newCoinBalance, route: '/shop' }
    })
  })
}

export default registerNotificationListeners
