import { Router, type RequestHandler } from 'express'
import {
  FriendSuggestionsRequestSchema,
  GroupChatAssistRequestSchema,
  MemoriesCollageRequestSchema,
  SocialChallengeRescueRequestSchema,
  SocialProofReviewRequestSchema
} from '../domain/schemas.js'
import { generateFriendSuggestions } from '../engines/friendMatcherEngine.js'
import { buildGroupChatAssist } from '../engines/groupChatAssistEngine.js'
import { buildMemoriesCollage } from '../engines/memoriesCollageEngine.js'
import { evaluateSocialChallengeRescue } from '../engines/socialChallengeRescueEngine.js'
import { evaluateSocialProofPeerReview } from '../engines/socialProofReviewEngine.js'
import { MOCK_GROUP_SCENARIOS } from '../mock/groupChatFixtures.js'
import {
  MOCK_CURRENT_USER_PROFILE,
  MOCK_FRIEND_CANDIDATES,
  MOCK_SOCIAL_MEMORIES_PHOTOS
} from '../mock/socialFriendsFixtures.js'

export function createSocialRoute(requireServiceKey: RequestHandler): Router {
  const router = Router()

  router.get('/mock-groups', (_req, res) => {
    res.status(200).json({
      success: true,
      data: Object.values(MOCK_GROUP_SCENARIOS)
    })
  })

  router.get('/mock-friend-pool', (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        currentUser: MOCK_CURRENT_USER_PROFILE,
        candidates: MOCK_FRIEND_CANDIDATES
      }
    })
  })

  router.get('/mock-memories-feed', (_req, res) => {
    res.status(200).json({
      success: true,
      data: {
        viewerUserId: MOCK_CURRENT_USER_PROFILE.userId,
        viewerFriendIds: MOCK_CURRENT_USER_PROFILE.friendIds ?? [],
        photos: MOCK_SOCIAL_MEMORIES_PHOTOS
      }
    })
  })

  // Public preview route for unauthenticated mock testing (0 LLM quota)
  router.post('/group-assist-preview', (req, res) => {
    const parsed = GroupChatAssistRequestSchema.safeParse(req.body ?? {})
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'Invalid group assist preview payload'
        }
      })
      return
    }

    const payload = buildGroupChatAssist(parsed.data)
    res.status(200).json({ success: true, data: payload })
  })

  // Backend-mediated route: AI builds structured message payload; backend authorizes, persists, and emits
  router.post('/group-assist', requireServiceKey, (req, res) => {
    const parsed = GroupChatAssistRequestSchema.safeParse(req.body ?? {})
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'Invalid group assist payload'
        }
      })
      return
    }

    const payload = buildGroupChatAssist(parsed.data)
    res.status(200).json({ success: true, data: payload })
  })

  // Smart Friend Suggestions (preview + backend-mediated)
  router.post('/friend-suggestions-preview', (req, res) => {
    const parsed = FriendSuggestionsRequestSchema.safeParse(req.body ?? {})
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'Invalid friend suggestions preview payload'
        }
      })
      return
    }

    const payload = generateFriendSuggestions(parsed.data)
    res.status(200).json({ success: true, data: payload })
  })

  router.post('/friend-suggestions', requireServiceKey, (req, res) => {
    const parsed = FriendSuggestionsRequestSchema.safeParse(req.body ?? {})
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'Invalid friend suggestions payload'
        }
      })
      return
    }

    const payload = generateFriendSuggestions(parsed.data)
    res.status(200).json({ success: true, data: payload })
  })

  // Auto "Memories Cinema / Photo Palette" Collage for friends-only social photos
  router.post('/memories-collage-preview', (req, res) => {
    const parsed = MemoriesCollageRequestSchema.safeParse(req.body ?? {})
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'Invalid memories collage preview payload'
        }
      })
      return
    }

    const payload = buildMemoriesCollage(parsed.data)
    res.status(200).json({ success: true, data: payload })
  })

  router.post('/memories-collage', requireServiceKey, (req, res) => {
    const parsed = MemoriesCollageRequestSchema.safeParse(req.body ?? {})
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'Invalid memories collage payload'
        }
      })
      return
    }

    const payload = buildMemoriesCollage(parsed.data)
    res.status(200).json({ success: true, data: payload })
  })

  // Social-Challenge & Duo Streak Rescue (preview + backend-mediated)
  router.post('/challenge-rescue-preview', (req, res) => {
    const parsed = SocialChallengeRescueRequestSchema.safeParse(req.body ?? {})
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'Invalid challenge rescue payload'
        }
      })
      return
    }
    res.status(200).json({ success: true, data: evaluateSocialChallengeRescue(parsed.data) })
  })

  router.post('/challenge-rescue', requireServiceKey, (req, res) => {
    const parsed = SocialChallengeRescueRequestSchema.safeParse(req.body ?? {})
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'Invalid challenge rescue payload'
        }
      })
      return
    }
    res.status(200).json({ success: true, data: evaluateSocialChallengeRescue(parsed.data) })
  })

  // Community Peer-Review for Social Proof Posts (+15 XP verified vs -20 XP / -1 Streak removed)
  router.post('/proof-review-preview', (req, res) => {
    const parsed = SocialProofReviewRequestSchema.safeParse(req.body ?? {})
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message || 'Invalid proof review payload'
        }
      })
      return
    }
    res.status(200).json({ success: true, data: evaluateSocialProofPeerReview(parsed.data) })
  })

  return router
}
