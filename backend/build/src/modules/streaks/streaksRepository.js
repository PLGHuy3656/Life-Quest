import prisma from "../../config/database.js";

// Tạo quy tắc streak
const createRule = async (userId, data, tx) => {
  const db = tx || prisma;
  return await db.streakRule.create({
    data: {
      userId,
      ruleType: data.ruleType,
      targetId: data.targetId || null,
      targetValue: data.targetValue !== undefined ? data.targetValue : null,
      frequency: data.frequency || 'DAILY'
    }
  });
};

// Lấy danh sách quy tắc streak của User
const findRulesByUserId = async (userId, {
  isActive
} = {}, tx) => {
  const db = tx || prisma;
  const where = {
    userId
  };
  if (isActive !== undefined) {
    where.isActive = isActive;
  }
  return await db.streakRule.findMany({
    where,
    orderBy: {
      createdAt: 'desc'
    }
  });
};

// Tìm quy tắc theo ID
const findRuleById = async (ruleId, tx) => {
  const db = tx || prisma;
  return await db.streakRule.findUnique({
    where: {
      id: ruleId
    }
  });
};

// Cập nhật quy tắc
const updateRule = async (ruleId, data, tx) => {
  const db = tx || prisma;
  return await db.streakRule.update({
    where: {
      id: ruleId
    },
    data
  });
};

// Vô hiệu hóa hoặc xóa quy tắc
const deleteRule = async (ruleId, tx) => {
  const db = tx || prisma;
  return await db.streakRule.update({
    where: {
      id: ruleId
    },
    data: {
      isActive: false
    }
  });
};

// Lấy danh sách streaks của User kèm thông tin Rule
const findStreaksByUserId = async (userId, tx) => {
  const db = tx || prisma;
  return await db.streak.findMany({
    where: {
      userId
    },
    include: {
      rule: true
    },
    orderBy: {
      updatedAt: 'desc'
    }
  });
};

// Tìm bản ghi streak theo user và rule
const findStreakByRuleId = async (userId, ruleId, tx) => {
  const db = tx || prisma;
  return await db.streak.findUnique({
    where: {
      userId_ruleId: {
        userId,
        ruleId
      }
    },
    include: {
      rule: true
    }
  });
};

// Lưu tiến trình streak
const upsertStreak = async (userId, ruleId, data, tx) => {
  const db = tx || prisma;
  return await db.streak.upsert({
    where: {
      userId_ruleId: {
        userId,
        ruleId
      }
    },
    update: data,
    create: {
      userId,
      ruleId,
      ...data
    },
    include: {
      rule: true
    }
  });
};

// Đếm số lượng vật phẩm STREAK_FREEZE khả dụng của User
const countStreakFreezeItems = async (userId, tx) => {
  const db = tx || prisma;
  const agg = await db.userInventory.aggregate({
    where: {
      userId,
      quantity: {
        gt: 0
      },
      rewardItem: {
        isActive: true,
        OR: [{
          code: 'STREAK_FREEZE'
        }, {
          category: 'STREAK_FREEZE'
        }]
      }
    },
    _sum: {
      quantity: true
    }
  });
  return agg._sum.quantity || 0;
};

// Lấy timezone từ UserSettings
const getUserTimezone = async (userId, tx) => {
  const db = tx || prisma;
  const settings = await db.userSettings.findUnique({
    where: {
      userId
    },
    select: {
      timezone: true
    }
  });
  return settings?.timezone || process.env.CRON_TIMEZONE || 'Asia/Ho_Chi_Minh';
};
export const streaksRepository = {
  createRule,
  findRulesByUserId,
  findRuleById,
  updateRule,
  deleteRule,
  findStreaksByUserId,
  findStreakByRuleId,
  upsertStreak,
  countStreakFreezeItems,
  getUserTimezone
};