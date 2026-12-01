import { heartService } from "../modules/gamification/heartService.js";
export const runHeartDailyEvaluationJob = async (options = {}) => {
  return await heartService.runDailyHeartEvaluationJob(options);
};