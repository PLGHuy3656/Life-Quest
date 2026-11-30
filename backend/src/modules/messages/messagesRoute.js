import express from 'express'
import authenticate from '../../common/middleware/authenticate.js'
import validate from '../../common/middleware/validate.js'
import { messagesValidation } from './messagesValidation.js'
import { messagesController } from './messagesController.js'

const Router = express.Router()

Router.get('/', authenticate, messagesController.getConversations)
Router.post('/direct', authenticate, validate(messagesValidation.createDirect), messagesController.createDirect)
Router.post('/group', authenticate, validate(messagesValidation.createGroup), messagesController.createGroup)
Router.delete('/:conversationId', authenticate, validate(messagesValidation.conversationIdParam), messagesController.deleteGroup)
Router.post('/:conversationId/leave', authenticate, validate(messagesValidation.conversationIdParam), messagesController.leaveGroup)
Router.get('/:conversationId/messages', authenticate, validate(messagesValidation.getMessages), messagesController.getMessages)
Router.post('/:conversationId/messages', authenticate, validate(messagesValidation.sendMessage), messagesController.sendMessage)
Router.post('/:conversationId/read', authenticate, validate(messagesValidation.markRead), messagesController.markRead)

export const conversationsRoute = Router
