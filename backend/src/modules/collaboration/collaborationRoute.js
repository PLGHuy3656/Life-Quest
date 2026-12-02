import express from 'express'
import authenticate from '../../common/middleware/authenticate.js'
import validate from '../../common/middleware/validate.js'
import { collaborationController } from './collaborationController.js'
import { collaborationValidation } from './collaborationValidation.js'

const router = express.Router()

router.use(authenticate)

// INT-01I.1 Activity Sharing & Work Hub Collaboration
router.get('/shareable', collaborationController.listShareable)
router.get('/hub', collaborationController.getHub)
router.get('/shared-detail', validate(collaborationValidation.sharedDetailQuery), collaborationController.getSharedDetail)
router.get('/shared-goal/:goalId', collaborationController.getSharedGoal)
router.post('/share', validate(collaborationValidation.shareActivity), collaborationController.shareActivity)

// INT-01I.2 Automatic Social Streak
router.get(
  '/conversations/:conversationId/streak',
  validate(collaborationValidation.conversationIdParam),
  collaborationController.getConversationStreak
)

// INT-01I.3 Collaboration Invitations (Task / Habit)
router.post(
  '/invitations',
  validate(collaborationValidation.createCollaboration),
  collaborationController.createCollaboration
)
router.post(
  '/invitations/:collaborationId/respond',
  validate(collaborationValidation.respondCollaboration),
  collaborationController.respondCollaboration
)
router.post(
  '/invitations/:collaborationId/cancel',
  validate(collaborationValidation.collaborationIdParam),
  collaborationController.cancelCollaboration
)
router.post(
  '/invitations/:collaborationId/complete',
  validate(collaborationValidation.recordExecutionBody),
  collaborationController.completeCollaboration
)

// INT-01I.4 & INT-01I.5 Non-Wagering Duo & Group Challenges
router.post(
  '/challenges',
  validate(collaborationValidation.createChallenge),
  collaborationController.createChallenge
)
router.post(
  '/challenges/:challengeId/respond',
  validate(collaborationValidation.respondChallenge),
  collaborationController.respondChallenge
)
router.post(
  '/challenges/:challengeId/progress',
  validate(collaborationValidation.recordExecutionBody),
  collaborationController.progressChallenge
)
router.post(
  '/challenges/:challengeId/finalize',
  validate(collaborationValidation.challengeIdParam),
  collaborationController.finalizeChallenge
)
router.post(
  '/challenges/:challengeId/cancel',
  validate(collaborationValidation.challengeIdParam),
  collaborationController.cancelChallenge
)

// INT-01I.5 Cooperative Group Quests
router.post(
  '/group-quests',
  validate(collaborationValidation.createGroupQuest),
  collaborationController.createGroupQuest
)
router.post(
  '/group-quests/:groupQuestId/respond',
  validate(collaborationValidation.respondGroupQuest),
  collaborationController.respondGroupQuest
)
router.post(
  '/group-quests/:groupQuestId/progress',
  validate(collaborationValidation.recordExecutionBody),
  collaborationController.progressGroupQuest
)

export const collaborationRoute = router
