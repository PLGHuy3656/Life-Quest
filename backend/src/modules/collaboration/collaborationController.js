import { StatusCodes } from 'http-status-codes'
import { collaborationService } from './collaborationService.js'
import { collaborationHubService } from './collaborationHubService.js'
import { socialStreakService } from './socialStreakService.js'
import { challengeExecutionService } from './challengeExecutionService.js'
import { groupQuestRbacService } from './groupQuestRbacService.js'
import prisma from '../../config/database.js'
import ApiError from '../../common/errors/ApiError.js'
import { resolveTestClock } from '../../common/utils/testClock.js'

const getTestClock = (req) => resolveTestClock(req)

async function listShareable(req, res, next) {
  try {
    const data = await collaborationService.listShareableActivities(req.user.id, getTestClock(req))
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function shareActivity(req, res, next) {
  try {
    const data = await collaborationService.shareActivityToConversation(req.user.id, req.body, getTestClock(req))
    return res.status(StatusCodes.CREATED).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function getConversationStreak(req, res, next) {
  try {
    const { conversationId } = req.params
    const member = await prisma.conversationMember.findFirst({
      where: { conversationId, userId: req.user.id, leftAt: null }
    })
    if (!member) throw new ApiError(403, 'Not a member of this conversation', 'FORBIDDEN')
    const data = await socialStreakService.getConversationStreakStatus(conversationId, req.user.id, getTestClock(req))
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function createCollaboration(req, res, next) {
  try {
    const data = await collaborationService.createCollaboration(req.user.id, req.body)
    return res.status(StatusCodes.CREATED).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function respondCollaboration(req, res, next) {
  try {
    const data = await collaborationService.respondCollaboration(
      req.user.id,
      req.params.collaborationId,
      req.body.accept,
      getTestClock(req)
    )
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function cancelCollaboration(req, res, next) {
  try {
    const data = await collaborationService.cancelCollaboration(req.user.id, req.params.collaborationId)
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function completeCollaboration(req, res, next) {
  try {
    const data = await collaborationService.recordCollaborationCompletion(
      req.user.id,
      req.params.collaborationId,
      req.body
    )
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function createChallenge(req, res, next) {
  try {
    const data = await collaborationService.createConversationChallenge(req.user.id, req.body, getTestClock(req))
    return res.status(StatusCodes.CREATED).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function respondChallenge(req, res, next) {
  try {
    const data = await collaborationService.respondChallenge(
      req.user.id,
      req.params.challengeId,
      req.body.accept,
      getTestClock(req)
    )
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function progressChallenge(req, res, next) {
  try {
    const data = await collaborationService.recordChallengeProgress(
      req.user.id,
      req.params.challengeId,
      req.body,
      getTestClock(req)
    )
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function finalizeChallenge(req, res, next) {
  try {
    const data = await collaborationService.finalizeChallenge(
      req.user.id,
      req.params.challengeId,
      getTestClock(req)
    )
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function cancelChallenge(req, res, next) {
  try {
    const data = await collaborationService.cancelChallenge(req.user.id, req.params.challengeId)
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function createGroupQuest(req, res, next) {
  try {
    const data = await collaborationService.createGroupQuest(req.user.id, req.body)
    return res.status(StatusCodes.CREATED).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function respondGroupQuest(req, res, next) {
  try {
    const data = await collaborationService.respondGroupQuest(
      req.user.id,
      req.params.groupQuestId,
      req.body.accept
    )
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function progressGroupQuest(req, res, next) {
  try {
    const data = await collaborationService.recordGroupQuestContribution(
      req.user.id,
      req.params.groupQuestId,
      req.body
    )
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function getHub(req, res, next) {
  try {
    const data = await collaborationHubService.getWorkHubCollaboration(req.user.id)
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function getSharedDetail(req, res, next) {
  try {
    const data = await collaborationHubService.getAuthorizedSharedDetail(req.user.id, req.query.messageId)
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function getSharedGoal(req, res, next) {
  try {
    const data = await collaborationHubService.getAuthorizedSharedGoal(req.user.id, req.params.goalId)
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function getChallengeDetail(req, res, next) {
  try {
    const data = await challengeExecutionService.getChallengeDailyDetail(
      req.user.id,
      req.params.challengeId,
      getTestClock(req)
    )
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function completeChallengeDay(req, res, next) {
  try {
    const data = await challengeExecutionService.completeChallengeDay(
      req.user.id,
      req.params.challengeId,
      req.body,
      getTestClock(req)
    )
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function assignGroupQuestTask(req, res, next) {
  try {
    const data = await groupQuestRbacService.assignTask(
      req.user.id,
      req.params.groupQuestId,
      req.params.questId,
      req.body.assigneeUserId
    )
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function updateGroupQuestMemberRole(req, res, next) {
  try {
    const data = await groupQuestRbacService.updateMemberRole(
      req.user.id,
      req.params.groupQuestId,
      req.params.targetUserId,
      req.body.role
    )
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function removeGroupQuestMember(req, res, next) {
  try {
    const data = await groupQuestRbacService.removeOrLeaveMember(
      req.user.id,
      req.params.groupQuestId,
      req.params.targetUserId,
      { isSelfLeave: false }
    )
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function leaveGroupQuest(req, res, next) {
  try {
    const data = await groupQuestRbacService.removeOrLeaveMember(
      req.user.id,
      req.params.groupQuestId,
      req.user.id,
      { isSelfLeave: true }
    )
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function transferGroupQuestOwnership(req, res, next) {
  try {
    const data = await groupQuestRbacService.transferOwnership(
      req.user.id,
      req.params.groupQuestId,
      req.body.newOwnerUserId
    )
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

async function inviteGroupQuestMembers(req, res, next) {
  try {
    const data = await groupQuestRbacService.inviteMembers(
      req.user.id,
      req.params.groupQuestId,
      req.body.inviteeIds
    )
    return res.status(StatusCodes.OK).json({ success: true, data })
  } catch (err) {
    return next(err)
  }
}

export const collaborationController = {
  listShareable,
  shareActivity,
  getHub,
  getSharedDetail,
  getSharedGoal,
  getConversationStreak,
  createCollaboration,
  respondCollaboration,
  cancelCollaboration,
  completeCollaboration,
  createChallenge,
  respondChallenge,
  progressChallenge,
  finalizeChallenge,
  cancelChallenge,
  getChallengeDetail,
  completeChallengeDay,
  createGroupQuest,
  respondGroupQuest,
  progressGroupQuest,
  assignGroupQuestTask,
  updateGroupQuestMemberRole,
  removeGroupQuestMember,
  leaveGroupQuest,
  transferGroupQuestOwnership,
  inviteGroupQuestMembers
}
