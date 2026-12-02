# INT01J MESSAGE TYPE COMPATIBILITY

Schema giữ enum TEXT, IMAGE, PROOF_SHARE, QUEST_INVITE, CHALLENGE, STREAK_NOTICE, TASK_COLLAB_INVITE, HABIT_DUEL_INVITE, DUEL_RESULT, SHARED_COMPLETED_ACTIVITY và SYSTEM. Validator chỉ cho TEXT/IMAGE, service draft hiện chỉ chấp nhận TEXT. Các loại nghiệp vụ phải do domain authority phát, không nhận metadata tùy ý từ client.
