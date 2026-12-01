import express from 'express';
import { schedulesController } from "./schedulesController.js";
import { schedulesValidation } from "./schedulesValidation.js";
import validate from "../../common/middleware/validate.js";
import authenticate from "../../common/middleware/authenticate.js";
import { getHabitHistory } from "./habitHistory.js";
const Router = express.Router();
Router.get('/:scheduleId/history', authenticate, async (req, res) => {
  const data = await getHabitHistory(req.user.id, req.params.scheduleId);
  res.json({
    success: true,
    data
  });
});

// /schedules (user-scoped list for Habit & Journey Calendar)
Router.route('/').get(authenticate, validate(schedulesValidation.getSchedulesByUserId), schedulesController.getSchedulesByUserId);

// /quests/:questId/schedules
Router.route('/:questId/schedules').get(authenticate, validate(schedulesValidation.getSchedulesByQuestId), schedulesController.getSchedulesByQuestId).post(authenticate, validate(schedulesValidation.createSchedule), schedulesController.createSchedule);

// /schedules/:scheduleId
Router.route('/:scheduleId').patch(authenticate, validate(schedulesValidation.updateSchedule), schedulesController.updateSchedule).delete(authenticate, validate(schedulesValidation.deactivateSchedule), schedulesController.deactivateSchedule);
export const schedulesRoute = Router;