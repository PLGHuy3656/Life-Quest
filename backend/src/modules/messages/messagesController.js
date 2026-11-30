import { StatusCodes } from 'http-status-codes'
import { messagesService } from './messagesService.js'

const getConversations = async (req, res, next) => {
  try {
    const conversations = await messagesService.getConversations(req.user.id)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: conversations
    })
  } catch (error) {
    next(error)
  }
}

const createDirect = async (req, res, next) => {
  try {
    const conversation = await messagesService.getOrCreateDirectConversation(req.user.id, req.body.targetUserId)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: conversation
    })
  } catch (error) {
    next(error)
  }
}

const createGroup = async (req, res, next) => {
  try {
    const conversation = await messagesService.createGroupConversation(req.user.id, req.body)
    return res.status(StatusCodes.CREATED).json({
      success: true,
      data: conversation
    })
  } catch (error) {
    next(error)
  }
}

const getMessages = async (req, res, next) => {
  try {
    const { conversationId } = req.params
    const result = await messagesService.getMessages(req.user.id, conversationId, req.query)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result.messages,
      pagination: result.pagination
    })
  } catch (error) {
    next(error)
  }
}

const sendMessage = async (req, res, next) => {
  try {
    const { conversationId } = req.params
    const message = await messagesService.sendMessage(req.user.id, conversationId, req.body)
    return res.status(StatusCodes.CREATED).json({
      success: true,
      data: message
    })
  } catch (error) {
    next(error)
  }
}

const markRead = async (req, res, next) => {
  try {
    const { conversationId } = req.params
    const result = await messagesService.markAsRead(req.user.id, conversationId, req.body?.messageId)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

const deleteGroup = async (req, res, next) => {
  try {
    const result = await messagesService.deleteGroupConversation(req.user.id, req.params.conversationId)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

const leaveGroup = async (req, res, next) => {
  try {
    const result = await messagesService.leaveGroupConversation(req.user.id, req.params.conversationId)
    return res.status(StatusCodes.OK).json({
      success: true,
      data: result
    })
  } catch (error) {
    next(error)
  }
}

export const messagesController = {
  getConversations,
  createDirect,
  createGroup,
  deleteGroup,
  leaveGroup,
  getMessages,
  sendMessage,
  markRead
}
