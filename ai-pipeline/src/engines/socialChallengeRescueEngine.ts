import type {
  SocialChallengeRescueRequest,
  SocialChallengeRescueResponse,
  StreakRescueActionType,
  StreakRiskLevel
} from '../domain/types.js'

/**
 * Social-Challenge & Duo Streak Rescue Engine
 * Connects UserStreak + DuoPartnership + ChallengeParticipant + Poke + StreakFreeze + MemoriesCollage.
 */
export function evaluateSocialChallengeRescue(
  req: SocialChallengeRescueRequest = {}
): SocialChallengeRescueResponse {
  const userName = req.userName?.trim() || 'Bạn'
  const partnerName = req.partnerName?.trim() || 'Minh Anh'
  const challengeTitle = req.challengeTitle?.trim() || 'Thử thách Duo 7 ngày dậy sớm & chạy bộ'
  const currentStreak = Math.max(0, req.currentStreak ?? 9)
  const freezeCount = Math.max(0, req.freezeCount ?? 1)
  const userDone = req.userCompletedToday ?? false
  const partnerDone = req.partnerCompletedToday ?? true
  const progressPct = Math.max(0, Math.min(100, req.challengeProgressPercent ?? 50))
  const hour = Math.max(0, Math.min(23, req.localHour ?? 20))

  const quickRescueQuest = {
    title: 'Chốt nhanh 10 phút ôn tập / giãn cơ giữ chuỗi',
    estimatedMinutes: 10,
    xpReward: 25,
    coinReward: 10
  }

  const socialTierBadge =
    currentStreak >= 30
      ? 'LEGEND_SQUAD'
      : currentStreak >= 14
        ? 'GOLD_STREAKER'
        : currentStreak >= 7
          ? 'SILVER_DUO'
          : 'BRONZE_ALLY'
  const duoMultiplier =
    currentStreak >= 30 ? 2.0 : currentStreak >= 14 ? 1.5 : currentStreak >= 7 ? 1.25 : 1.1
  const nextTierHint =
    currentStreak >= 30
      ? 'Đã đạt danh hiệu cao nhất Huyền Thoại Đồng Hành (x2.0 XP)!'
      : currentStreak >= 14
        ? `Còn ${30 - currentStreak} ngày nữa lên Huyền Thoại Đồng Hành (x2.0 XP)!`
        : currentStreak >= 7
          ? `Còn ${14 - currentStreak} ngày nữa lên Cặp Đôi Vàng (x1.5 XP)!`
          : `Còn ${7 - currentStreak} ngày nữa lên Cặp Đôi Bạc (x1.25 XP)!`
  const wagerPool = {
    entryCoin: 20,
    totalPoolCoin: 40,
    potentialPayoutCoin: 40
  }
  const rivalryAlert =
    userDone && partnerDone
      ? `🏆 Bạn và ${partnerName} đang đồng hạng Top 1 trên BXH "${challengeTitle}"!`
      : `${partnerName} đang bám sát cách bạn chỉ 15 XP trên BXH "${challengeTitle}"!`

  // Case 1: Both completed today -> SAFE + trigger Memories Collage at 50% or 100% milestone
  if (userDone && partnerDone) {
    const triggerCollage = progressPct >= 50
    return {
      riskLevel: 'SAFE',
      recommendedAction: 'CELEBRATE_AND_COLLAGE',
      currentStreak,
      freezeCount,
      challengeTitle,
      partnerName,
      pokeMessage: `🔥 Đỉnh quá ${partnerName} ơi! Cả hai tụi mình đều xong hôm nay — nâng chuỗi ${challengeTitle} lên ${currentStreak + 1} ngày rồi!`,
      quickRescueQuest,
      shouldOfferFreeze: false,
      shouldTriggerMemoriesCollage: triggerCollage,
      mascotCue: {
        emotion: 'happy',
        animationTrigger: 'CELEBRATE_CHALLENGE'
      },
      gamificationBonus: {
        duoMultiplier,
        bonusXp: Math.round(40 * duoMultiplier),
        bonusCoin: 20,
        socialTierBadge,
        nextTierHint,
        rivalryAlert,
        wagerPool
      },
      foxAdvice: triggerCollage
        ? `Cả hai đều hoàn thành và thử thách đã đạt ${progressPct}%! Nhận +${Math.round(40 * duoMultiplier)} Bonus XP (x${duoMultiplier}) & bấm ghép ngay ảnh Memories Cinema 8 ô nhé!`
        : `Tuyệt vời ${userName}! Cả hai đều xong hôm nay — chuỗi ${currentStreak} ngày hoàn toàn an toàn!`
    }
  }

  // Case 2: User already done, partner hasn't -> Poke partner!
  if (userDone && !partnerDone) {
    const riskLevel: StreakRiskLevel = hour >= 22 ? 'CRITICAL' : 'AT_RISK'
    return {
      riskLevel,
      recommendedAction: 'POKE_PARTNER',
      currentStreak,
      freezeCount,
      challengeTitle,
      partnerName,
      pokeMessage: `👉 Chọc nhẹ ${partnerName} nè! ${userName} xong phần hôm nay rồi, còn bạn chốt nhanh 1 việc nữa là giữ trọn chuỗi ${currentStreak} ngày của "${challengeTitle}" nha!`,
      quickRescueQuest,
      shouldOfferFreeze: false,
      shouldTriggerMemoriesCollage: false,
      mascotCue: {
        emotion: 'playful',
        animationTrigger: 'POKE_NUDGE'
      },
      gamificationBonus: {
        duoMultiplier,
        bonusXp: 15,
        bonusCoin: 5,
        socialTierBadge,
        nextTierHint,
        rivalryAlert,
        wagerPool
      },
      foxAdvice: `${userName} đã xong phần mình rồi, chỉ còn ${partnerName} thôi! Bấm Poke gửi lời nhắc từ Fox để kéo đồng đội về đích (+15 XP Đồng đội).`
    }
  }

  // Case 3: User hasn't done yet
  const isLateNight = hour >= 22
  const riskLevel: StreakRiskLevel = isLateNight ? 'CRITICAL' : 'AT_RISK'
  const shouldOfferFreeze = isLateNight && freezeCount > 0
  const recommendedAction: StreakRescueActionType = shouldOfferFreeze
    ? 'USE_STREAK_FREEZE'
    : 'QUICK_RESCUE_QUEST'

  return {
    riskLevel,
    recommendedAction,
    currentStreak,
    freezeCount,
    challengeTitle,
    partnerName,
    pokeMessage: `🔥 ${partnerName} đang chờ ${userName} hoàn thành 1 việc nhỏ nữa để bảo vệ chuỗi ${currentStreak} ngày đó!`,
    quickRescueQuest,
    shouldOfferFreeze,
    shouldTriggerMemoriesCollage: false,
    mascotCue: {
      emotion: isLateNight ? 'alert' : 'encouraging',
      animationTrigger: isLateNight ? 'URGENT_ALERT' : 'ENCOURAGE_RESCUE'
    },
    gamificationBonus: {
      duoMultiplier,
      bonusXp: Math.round(quickRescueQuest.xpReward * duoMultiplier),
      bonusCoin: quickRescueQuest.coinReward,
      socialTierBadge,
      nextTierHint,
      rivalryAlert,
      wagerPool
    },
    foxAdvice: shouldOfferFreeze
      ? `Đã ${hour}:00 rồi và bạn đang có ${freezeCount} Streak Freeze! Nếu tối nay quá bận, kích hoạt Freeze hoặc chốt nhanh nhiệm vụ cứu chuỗi 10 phút để giữ chuỗi ${currentStreak} ngày!`
      : `${partnerName} đã xong rồi đó ${userName}! Làm nhanh nhiệm vụ cứu chuỗi 10 phút để nhận +${Math.round(quickRescueQuest.xpReward * duoMultiplier)} XP (x${duoMultiplier}) giữ trọn chuỗi ${currentStreak} ngày!`
  }
}
