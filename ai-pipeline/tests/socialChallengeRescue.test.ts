import { describe, expect, it } from 'vitest'
import { evaluateSocialChallengeRescue } from '../src/engines/socialChallengeRescueEngine.js'
import { evaluateSocialProofPeerReview } from '../src/engines/socialProofReviewEngine.js'

describe('Social-Challenge & Duo Streak Rescue Engine', () => {
  it('recommends POKE_PARTNER when user finished today but partner has not', () => {
    const res = evaluateSocialChallengeRescue({
      userName: 'Khánh',
      partnerName: 'Minh Anh',
      currentStreak: 9,
      userCompletedToday: true,
      partnerCompletedToday: false,
      localHour: 20
    })
    expect(res.recommendedAction).toBe('POKE_PARTNER')
    expect(res.riskLevel).toBe('AT_RISK')
    expect(res.pokeMessage).toContain('Minh Anh')
  })

  it('recommends USE_STREAK_FREEZE late at night when freezeCount > 0', () => {
    const res = evaluateSocialChallengeRescue({
      userCompletedToday: false,
      partnerCompletedToday: true,
      freezeCount: 1,
      localHour: 23
    })
    expect(res.recommendedAction).toBe('USE_STREAK_FREEZE')
    expect(res.riskLevel).toBe('CRITICAL')
    expect(res.shouldOfferFreeze).toBe(true)
  })

  it('triggers CELEBRATE_AND_COLLAGE when both finished and challenge reached >= 50%', () => {
    const res = evaluateSocialChallengeRescue({
      userCompletedToday: true,
      partnerCompletedToday: true,
      challengeProgressPercent: 100
    })
    expect(res.riskLevel).toBe('SAFE')
    expect(res.recommendedAction).toBe('CELEBRATE_AND_COLLAGE')
    expect(res.shouldTriggerMemoriesCollage).toBe(true)
    expect(res.gamificationBonus.wagerPool.potentialPayoutCoin).toBe(40)
  })

  it('evaluates Social Proof Peer-Review for +15 XP approval and -20 XP / -1 Streak removal', () => {
    const verified = evaluateSocialProofPeerReview({
      postId: 'p-1',
      questTitle: 'Chạy bộ 20 phút',
      legitVotes: 2,
      flagVotes: 0
    })
    expect(verified.status).toBe('COMMUNITY_VERIFIED')
    expect(verified.xpDelta).toBe(15)
    expect(verified.shouldRemovePost).toBe(false)

    const removed = evaluateSocialProofPeerReview({
      postId: 'p-2',
      questTitle: 'Chạy bộ 20 phút',
      legitVotes: 0,
      flagVotes: 2
    })
    expect(removed.status).toBe('REMOVED_INVALID')
    expect(removed.xpDelta).toBe(-20)
    expect(removed.streakDelta).toBe(-1)
    expect(removed.shouldRemovePost).toBe(true)
  })
})
