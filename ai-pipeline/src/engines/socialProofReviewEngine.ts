import type {
  SocialProofReviewRequest,
  SocialProofReviewResponse
} from '../domain/types.js'

/**
 * Community Peer-Review Engine for Social Proof Posts.
 * - >= 2 legit votes (and exceeding flags) -> COMMUNITY_VERIFIED (+15 XP)
 * - >= 2 flag votes (and >= legit votes) -> REMOVED_INVALID (-20 XP, -1 Streak, remove post)
 */
export function evaluateSocialProofPeerReview(
  req: SocialProofReviewRequest
): SocialProofReviewResponse {
  const author = req.authorName?.trim() || 'Bạn'

  if (req.flagVotes >= 2 && req.flagVotes >= req.legitVotes) {
    return {
      postId: req.postId,
      status: 'REMOVED_INVALID',
      xpDelta: -20,
      streakDelta: -1,
      shouldRemovePost: true,
      badgeLabel: '🚩 Đã gỡ bài (-20 XP · -1 Streak)',
      foxMessage: `Bài ảnh "${req.questTitle}" của ${author} bị cộng đồng báo không khớp nhiệm vụ (${req.flagVotes} phiếu). Hệ thống đã gỡ bài, trừ 20 XP và thu hồi 1 Streak!`
    }
  }

  if (req.legitVotes >= 2 && req.legitVotes > req.flagVotes) {
    return {
      postId: req.postId,
      status: 'COMMUNITY_VERIFIED',
      xpDelta: 15,
      streakDelta: 0,
      shouldRemovePost: false,
      badgeLabel: `✅ Cộng đồng Xác thực (+15 XP)`,
      foxMessage: `Quá uy tín! ${req.legitVotes} bạn bè đã xác thực ảnh "${req.questTitle}" của ${author} (+15 Bonus XP)!`
    }
  }

  return {
    postId: req.postId,
    status: 'PENDING_COMMUNITY',
    xpDelta: 0,
    streakDelta: 0,
    shouldRemovePost: false,
    badgeLabel: `⏳ Chờ đánh giá (${req.legitVotes} 👍 / ${req.flagVotes} 🚩)`,
    foxMessage: `Ảnh "${req.questTitle}" đang chờ bạn bè kiểm chứng (cần 2 👍 để thưởng +15 XP, hoặc 2 🚩 sẽ bị gỡ bài).`
  }
}
