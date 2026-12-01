import express from 'express';
import { friendsController } from "./friendsController.js";
import { friendsValidation } from "./friendsValidation.js";
import validate from "../../common/middleware/validate.js";
import authenticate from "../../common/middleware/authenticate.js";

// Router cho /api/v1/friends
const friendsRouter = express.Router();
friendsRouter.get('/', authenticate, validate(friendsValidation.getFriends), friendsController.getFriends);
friendsRouter.get('/blocked', authenticate, validate(friendsValidation.getFriends), friendsController.getBlockedUsers);
friendsRouter.get('/search', authenticate, validate(friendsValidation.searchFriends), friendsController.searchFriends);
friendsRouter.get('/:friendId/profile', authenticate, validate(friendsValidation.friendIdParam), friendsController.getFriendProfile);
friendsRouter.delete('/:friendId', authenticate, validate(friendsValidation.friendIdParam), friendsController.removeFriend);
friendsRouter.post('/:friendId/block', authenticate, validate(friendsValidation.friendIdParam), friendsController.blockUser);
friendsRouter.post('/:friendId/unblock', authenticate, validate(friendsValidation.friendIdParam), friendsController.unblockUser);
friendsRouter.delete('/:friendId/block', authenticate, validate(friendsValidation.friendIdParam), friendsController.unblockUser);

// Router cho /api/v1/friend-requests
const friendRequestsRouter = express.Router();
friendRequestsRouter.route('/').get(authenticate, validate(friendsValidation.getFriendRequests), friendsController.getFriendRequests).post(authenticate, validate(friendsValidation.sendFriendRequest), friendsController.sendFriendRequest);
friendRequestsRouter.delete('/:requestId', authenticate, validate(friendsValidation.requestIdParam), friendsController.cancelFriendRequest);
friendRequestsRouter.post('/:requestId/accept', authenticate, validate(friendsValidation.requestIdParam), friendsController.acceptFriendRequest);
friendRequestsRouter.post('/:requestId/reject', authenticate, validate(friendsValidation.requestIdParam), friendsController.rejectFriendRequest);

// Router cho /api/v1/pokes
const pokesRouter = express.Router();
pokesRouter.post('/', authenticate, validate(friendsValidation.sendPoke), friendsController.sendPoke);
export const friendsRoute = friendsRouter;
export const friendRequestsRoute = friendRequestsRouter;
export const pokesRoute = pokesRouter;