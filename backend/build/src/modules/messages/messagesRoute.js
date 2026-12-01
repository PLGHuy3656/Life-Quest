import express from 'express';
import Joi from 'joi';
import jwt from 'jsonwebtoken';
import authenticate from "../../common/middleware/authenticate.js";
import ApiError from "../../common/errors/ApiError.js";
import { authRepository } from "../auth/authRepository.js";
import { messagesService } from "./messagesService.js";
import { messagesController } from "./messagesController.js";
import { messagesValidation } from "./messagesValidation.js";
import { conversationChanged, invitationChanged } from "../../realtime/messengerEvents.js";
const router = express.Router();
const id = Joi.string().uuid().required();
const secret = process.env.JWT_ACCESS_SECRET || (process.env.NODE_ENV === 'production' || process.env.BUILD_MODE === 'production' ? null : 'access_secret_default');
export const requireMessengerSession = async (req, _res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    const claims = jwt.verify(token, secret, {
      algorithms: ['HS256']
    });
    const session = typeof claims.sid === 'string' ? await authRepository.findActiveSessionById(claims.sid) : null;
    if (!session || session.userId !== req.user.id || session.user?.status !== 'ACTIVE' || session.user.deletedAt) {
      throw new ApiError(401, 'Session unavailable', 'SESSION_INVALID');
    }
    next();
  } catch {
    next(new ApiError(401, 'Session unavailable', 'SESSION_INVALID'));
  }
};
router.use(authenticate, requireMessengerSession);
function check(schema, value) {
  const result = schema.validate(value);
  if (result.error) throw new ApiError(400, 'Invalid request', 'VALIDATION_ERROR');
  return result.value;
}
function checkRequest(schema, req) {
  check(schema, {
    body: req.body,
    params: req.params,
    query: req.query
  });
}
function ok(res, data, code = 200) {
  return res.status(code).json({
    success: true,
    data
  });
}
router.get('/', messagesController.list);
router.get('/invitations', async (req, res) => ok(res, await messagesService.listInvitations(req.user.id)));
router.post('/direct', async (req, res) => {
  checkRequest(messagesValidation.createDirect, req);
  return messagesController.direct(req, res);
});
router.post('/group', async (req, res) => {
  checkRequest(messagesValidation.createGroup, req);
  const result = await messagesService.createGroupConversation(req.user.id, req.body);
  result.invitations.forEach(invitation => invitationChanged(invitation.recipientId));
  return ok(res, result, 201);
});
router.get('/:conversationId/messages', async (req, res) => {
  const value = check(messagesValidation.getMessages, {
    body: req.body,
    params: req.params,
    query: req.query
  });
  return messagesController.history(req, res, value.query);
});
router.get('/:conversationId/messages/search', async (req, res) => {
  const value = check(messagesValidation.searchMessages, {
    body: req.body,
    params: req.params,
    query: req.query
  });
  const result = await messagesService.searchMessages(req.user.id, req.params.conversationId, value.query);
  return res.json({
    success: true,
    data: result.messages,
    pagination: result.pagination
  });
});
router.post('/:conversationId/messages', async (req, res) => {
  const value = check(messagesValidation.sendMessage, {
    body: req.body,
    params: req.params,
    query: req.query
  });
  return messagesController.send(req, res, value.body);
});
router.post('/:conversationId/messages/:messageId/recall', async (req, res) => {
  checkRequest(messagesValidation.recallMessage, req);
  const result = await messagesService.recallMessage(req.user.id, req.params.conversationId, req.params.messageId);
  conversationChanged(req.params.conversationId);
  return ok(res, result);
});
router.get('/:conversationId/media', async (req, res) => {
  checkRequest(messagesValidation.conversationIdParam, req);
  return ok(res, await messagesService.getSharedMedia(req.user.id, req.params.conversationId));
});
router.post('/:conversationId/read', async (req, res) => {
  checkRequest(messagesValidation.markRead, req);
  return messagesController.read(req, res);
});
router.post('/:conversationId/leave', async (req, res) => {
  checkRequest(messagesValidation.conversationIdParam, req);
  const result = await messagesService.leaveGroupConversation(req.user.id, req.params.conversationId);
  conversationChanged(req.params.conversationId);
  return ok(res, result);
});
router.post('/:conversationId/invitations', async (req, res) => {
  check(Joi.object({
    recipientId: id
  }).unknown(false), req.body);
  check(id, req.params.conversationId);
  const result = await messagesService.createGroupInvitation(req.user.id, req.params.conversationId, req.body.recipientId);
  invitationChanged(req.body.recipientId);
  return ok(res, result, 201);
});
router.get('/:conversationId/invitations', async (req, res) => {
  check(id, req.params.conversationId);
  return ok(res, await messagesService.listGroupInvitations(req.user.id, req.params.conversationId));
});
router.post('/invitations/:invitationId/respond', async (req, res) => {
  check(id, req.params.invitationId);
  check(Joi.object({
    accept: Joi.boolean().strict().required()
  }).unknown(false), req.body);
  const result = await messagesService.respondToInvitation(req.user.id, req.params.invitationId, req.body.accept);
  conversationChanged(result.conversationId);
  return ok(res, result);
});
router.post('/invitations/:invitationId/cancel', async (req, res) => {
  check(id, req.params.invitationId);
  const result = await messagesService.cancelGroupInvitation(req.user.id, req.params.invitationId);
  invitationChanged(result.recipientId);
  return ok(res, result);
});
router.post('/:conversationId/manage', async (req, res) => {
  check(id, req.params.conversationId);
  const action = check(Joi.alternatives().try(Joi.object({
    type: Joi.valid('rename').required(),
    name: Joi.string().trim().min(1).max(200).required()
  }), Joi.object({
    type: Joi.valid('dissolve').required()
  }), Joi.object({
    type: Joi.valid('remove', 'transfer').required(),
    targetUserId: id
  }), Joi.object({
    type: Joi.valid('set-role').required(),
    targetUserId: id,
    role: Joi.valid('ADMIN', 'MEMBER').required()
  })), req.body);
  const result = await messagesService.manageGroup(req.user.id, req.params.conversationId, action);
  conversationChanged(req.params.conversationId);
  return ok(res, result);
});
router.delete('/:conversationId', async (req, res) => {
  check(id, req.params.conversationId);
  await messagesService.manageGroup(req.user.id, req.params.conversationId, {
    type: 'dissolve'
  });
  conversationChanged(req.params.conversationId);
  return ok(res, {
    conversationId: req.params.conversationId,
    deleted: true
  });
});
export const conversationsRoute = router;