// Adapted from the contributor REST controller; authorization remains in service.
import { messagesService } from "./messagesService.js";
import { conversationChanged } from "../../realtime/messengerEvents.js";
const list = async (req, res) => res.json({
  success: true,
  data: await messagesService.getConversations(req.user.id)
});
const direct = async (req, res) => {
  const data = await messagesService.getOrCreateDirectConversation(req.user.id, req.body.targetUserId);
  conversationChanged(data.id);
  return res.json({
    success: true,
    data
  });
};
const history = async (req, res, query) => {
  const result = await messagesService.getMessages(req.user.id, req.params.conversationId, query);
  return res.json({
    success: true,
    data: result.messages,
    pagination: result.pagination
  });
};
const send = async (req, res, body) => {
  const data = await messagesService.sendMessage(req.user.id, req.params.conversationId, body);
  conversationChanged(req.params.conversationId);
  return res.status(201).json({
    success: true,
    data
  });
};
const read = async (req, res) => {
  const data = await messagesService.markAsRead(req.user.id, req.params.conversationId, req.body.messageId);
  if (data.changed) conversationChanged(req.params.conversationId);
  return res.json({
    success: true,
    data
  });
};
export const messagesController = {
  list,
  direct,
  history,
  send,
  read
};