import type { FoxEventName, FoxEventPayloads } from '@/mascot/FoxEventMap'
import type { FoxOneShotClip } from '@/mascot/foxContract'
import type { ChallengeItem, ChallengeOutcome, StreakVisualState } from './challengeTypes'

/**
 * Verified Gate I / G1 / G3 Fox V2 Challenge & Streak clip registry.
 * Every clip maps to its exact typed FoxEventName in FoxEventMap.ts.
 * Never calls arbitrary strings or modifies immutable Fox Gate I sources.
 */
export type ChallengeFoxClipId =
  | 'challenge_invite'
  | 'challenge_accept'
  | 'challenge_start'
  | 'challenge_win'
  | 'challenge_lose'
  | 'challenge_draw'
  | 'duo_celebrate'
  | 'group_victory'
  | 'team_encourage'
  | 'streak_active'
  | 'group_streak_active'
  | 'streak_cheer'
  | 'streak_lost'
  | 'group_streak_lost'

export interface ChallengeFoxCueSpec {
  clipId: ChallengeFoxClipId
  eventName: FoxEventName
  labelVi: string
  reducedMotionCaption: string
  staticMood: 'happy' | 'cheer' | 'celebrate' | 'camp'
  badgeTone: 'coral' | 'teal' | 'gold' | 'navy' | 'muted'
  /** Optional typed payload builder conforming to FoxEventPayloads */
  buildPayload: (ctx?: { challengeId?: string; days?: number; members?: number }) => unknown
}

export const CHALLENGE_FOX_CUES: Record<ChallengeFoxClipId, ChallengeFoxCueSpec> = {
  challenge_invite: {
    clipId: 'challenge_invite',
    eventName: 'CHALLENGE_INVITED',
    labelVi: 'Lời mời thử thách',
    reducedMotionCaption: 'Fox vẫy tay gửi lời mời thử thách ấm áp đến bạn!',
    staticMood: 'happy',
    badgeTone: 'coral',
    buildPayload: (ctx): FoxEventPayloads['CHALLENGE_INVITED'] => ({
      challengeId: ctx?.challengeId,
    }),
  },
  challenge_accept: {
    clipId: 'challenge_accept',
    eventName: 'CHALLENGE_ACCEPTED',
    labelVi: 'Đã chấp nhận',
    reducedMotionCaption: 'Fox tự hào gật đầu — sẵn sàng đồng hành cùng nhau!',
    staticMood: 'cheer',
    badgeTone: 'teal',
    buildPayload: (ctx): FoxEventPayloads['CHALLENGE_ACCEPTED'] => ({
      challengeId: ctx?.challengeId,
    }),
  },
  challenge_start: {
    clipId: 'challenge_start',
    eventName: 'CHALLENGE_STARTED',
    labelVi: 'Bắt đầu thử thách',
    reducedMotionCaption: '3 · 2 · 1 — Bắt đầu hành trình mới nào!',
    staticMood: 'cheer',
    badgeTone: 'coral',
    buildPayload: (ctx): FoxEventPayloads['CHALLENGE_STARTED'] => ({
      challengeId: ctx?.challengeId,
      countdown: 3,
    }),
  },
  challenge_win: {
    clipId: 'challenge_win',
    eventName: 'CHALLENGE_WON',
    labelVi: 'Chiến thắng',
    reducedMotionCaption: 'Tuyệt vời! Fox giơ cao chiếc cúp chúc mừng chiến thắng của bạn.',
    staticMood: 'celebrate',
    badgeTone: 'gold',
    buildPayload: (ctx): FoxEventPayloads['CHALLENGE_WON'] => ({
      challengeId: ctx?.challengeId,
    }),
  },
  challenge_lose: {
    clipId: 'challenge_lose',
    eventName: 'CHALLENGE_LOST',
    labelVi: 'Động viên sau thử thách',
    reducedMotionCaption: 'Bạn đã nỗ lực rất tốt — Fox luôn cổ vũ cho chặng tiếp theo!',
    staticMood: 'camp',
    badgeTone: 'navy',
    buildPayload: (ctx): FoxEventPayloads['CHALLENGE_LOST'] => ({
      challengeId: ctx?.challengeId,
    }),
  },
  challenge_draw: {
    clipId: 'challenge_draw',
    eventName: 'CHALLENGE_DRAW',
    labelVi: 'Hòa ngang tài',
    reducedMotionCaption: 'Cả hai đều xuất sắc ngang tài ngang sức!',
    staticMood: 'happy',
    badgeTone: 'teal',
    buildPayload: (ctx): FoxEventPayloads['CHALLENGE_DRAW'] => ({
      challengeId: ctx?.challengeId,
    }),
  },
  duo_celebrate: {
    clipId: 'duo_celebrate',
    eventName: 'DUO_CELEBRATION',
    labelVi: 'Ăn mừng Duo',
    reducedMotionCaption: 'Đập tay ăn mừng đôi bạn đồng hành!',
    staticMood: 'celebrate',
    badgeTone: 'teal',
    buildPayload: (): FoxEventPayloads['DUO_CELEBRATION'] => ({
      partnerSide: 'left',
    }),
  },
  group_victory: {
    clipId: 'group_victory',
    eventName: 'GROUP_VICTORY',
    labelVi: 'Chiến thắng nhóm',
    reducedMotionCaption: 'Cả nhóm đã cùng nhau về đích rực rỡ!',
    staticMood: 'celebrate',
    badgeTone: 'gold',
    buildPayload: (ctx): FoxEventPayloads['GROUP_VICTORY'] => ({
      groupId: ctx?.challengeId,
      members: ctx?.members ?? 4,
    }),
  },
  team_encourage: {
    clipId: 'team_encourage',
    eventName: 'TEAM_ENCOURAGEMENT',
    labelVi: 'Cổ vũ đồng đội',
    reducedMotionCaption: 'Fox gửi lời cổ vũ ấm áp tiếp thêm năng lượng cho cả nhóm.',
    staticMood: 'cheer',
    badgeTone: 'coral',
    buildPayload: (): FoxEventPayloads['TEAM_ENCOURAGEMENT'] => ({
      side: 'right',
    }),
  },
  streak_active: {
    clipId: 'streak_active',
    eventName: 'STREAK_UPDATED',
    labelVi: 'Chuỗi đang cháy',
    reducedMotionCaption: 'Ngọn lửa chuỗi Duo đang rực sáng ổn định hôm nay.',
    staticMood: 'happy',
    badgeTone: 'coral',
    buildPayload: (ctx): FoxEventPayloads['STREAK_UPDATED'] => ({
      days: Math.max(1, ctx?.days ?? 1),
    }),
  },
  group_streak_active: {
    clipId: 'group_streak_active',
    eventName: 'GROUP_STREAK_ACTIVE',
    labelVi: 'Chuỗi nhóm đang cháy',
    reducedMotionCaption: 'Ngọn lửa chung của cả nhóm đang được giữ vững!',
    staticMood: 'cheer',
    badgeTone: 'teal',
    buildPayload: (ctx): FoxEventPayloads['GROUP_STREAK_ACTIVE'] => ({
      groupId: ctx?.challengeId,
      members: ctx?.members ?? 4,
      days: Math.max(1, ctx?.days ?? 1),
    }),
  },
  streak_cheer: {
    clipId: 'streak_cheer',
    eventName: 'STREAK_MILESTONE',
    labelVi: 'Cột mốc chuỗi',
    reducedMotionCaption: 'Chúc mừng cột mốc chuỗi mới đáng nhớ!',
    staticMood: 'celebrate',
    badgeTone: 'gold',
    buildPayload: (ctx): FoxEventPayloads['STREAK_MILESTONE'] => ({
      days: Math.max(3, ctx?.days ?? 7),
    }),
  },
  streak_lost: {
    clipId: 'streak_lost',
    eventName: 'STREAK_LOST',
    labelVi: 'Chuỗi vừa ngắt',
    reducedMotionCaption: 'Ngọn lửa vừa tạm tắt — cùng nhau thắp lại từ Ngày 1 nhé!',
    staticMood: 'camp',
    badgeTone: 'muted',
    buildPayload: (ctx): FoxEventPayloads['STREAK_LOST'] => ({
      previousDays: ctx?.days ?? 0,
    }),
  },
  group_streak_lost: {
    clipId: 'group_streak_lost',
    eventName: 'GROUP_STREAK_LOST',
    labelVi: 'Chuỗi nhóm vừa ngắt',
    reducedMotionCaption: 'Chuỗi nhóm tạm dừng — cả đội cùng bắt đầu lại hôm nay nhé!',
    staticMood: 'camp',
    badgeTone: 'muted',
    buildPayload: (ctx): FoxEventPayloads['GROUP_STREAK_LOST'] => ({
      groupId: ctx?.challengeId,
      members: ctx?.members ?? 4,
      previousDays: ctx?.days ?? 0,
    }),
  },
}

/** Verify compile-time alignment of non-loop one-shot clips with FoxOneShotClip */
export const VERIFIED_CHALLENGE_ONESHOT_CLIPS: readonly FoxOneShotClip[] = [
  'challenge_invite',
  'challenge_accept',
  'challenge_start',
  'challenge_win',
  'challenge_lose',
  'challenge_draw',
  'duo_celebrate',
  'group_victory',
  'team_encourage',
  'group_streak_active',
  'streak_cheer',
  'streak_lost',
  'group_streak_lost',
]

export function resolveDefaultFoxCueForChallenge(challenge: ChallengeItem): ChallengeFoxClipId {
  if (challenge.status === 'PENDING_INVITE') return 'challenge_invite'
  if (challenge.status === 'UPCOMING') return 'challenge_start'
  if (challenge.status === 'COMPLETED') {
    return resolveFoxCueForOutcome(challenge.outcome, challenge.mode === 'GROUP')
  }
  if (challenge.status === 'FAILED' || challenge.status === 'CANCELLED' || challenge.status === 'EXPIRED') {
    return challenge.mode === 'GROUP' ? 'group_streak_lost' : 'challenge_lose'
  }
  return resolveFoxCueForStreak(challenge.streak.state, challenge.mode === 'GROUP')
}

export function resolveFoxCueForOutcome(
  outcome: ChallengeOutcome,
  isGroup: boolean
): ChallengeFoxClipId {
  if (outcome === 'WIN') return 'challenge_win'
  if (outcome === 'DRAW') return 'challenge_draw'
  if (outcome === 'TEAM_COMPLETED') return isGroup ? 'group_victory' : 'duo_celebrate'
  return 'challenge_lose'
}

export function resolveFoxCueForStreak(
  state: StreakVisualState,
  isGroup: boolean
): ChallengeFoxClipId {
  if (state === 'MILESTONE_REACHED') return 'streak_cheer'
  if (state === 'BROKEN') return isGroup ? 'group_streak_lost' : 'streak_lost'
  if (state === 'AT_RISK') return 'team_encourage'
  if (state === 'MAINTAINED_TODAY' || state === 'ACTIVE') {
    return isGroup ? 'group_streak_active' : 'streak_active'
  }
  return 'challenge_start'
}

export function dispatchChallengeFoxCue(
  publish: (<E extends FoxEventName>(name: E, payload?: FoxEventPayloads[E]) => void) | undefined,
  clipId: ChallengeFoxClipId,
  ctx?: { challengeId?: string; days?: number; members?: number }
): ChallengeFoxCueSpec {
  const spec = CHALLENGE_FOX_CUES[clipId]
  if (publish) {
    const payload = spec.buildPayload(ctx)
    publish(spec.eventName, payload as FoxEventPayloads[typeof spec.eventName])
  }
  return spec
}
