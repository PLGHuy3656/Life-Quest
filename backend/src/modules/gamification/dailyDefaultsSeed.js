import prisma from '../../config/database.js'
import { DEFAULT_BASE_COIN, DEFAULT_BASE_XP } from './rewardFormula.js'

export const DEFAULT_DAILY_TASKS = [
  {
    title: 'Dọn gọn bàn học / góc làm việc (5 phút)',
    description: 'Sắp xếp lại góc học tập gọn gàng để sẵn sàng tập trung.',
    priority: 1,
    targetUnit: 'daily'
  },
  {
    title: 'Đọc 10 trang sách hoặc tài liệu',
    description: 'Duy trì thói quen đọc mỗi ngày.',
    priority: 2,
    targetUnit: 'daily'
  },
  {
    title: 'Đi bộ hoặc vận động nhẹ 15 phút',
    description: 'Vận động nhẹ giúp cơ thể tỉnh táo và giữ năng lượng.',
    priority: 2,
    targetUnit: 'daily'
  },
  {
    title: 'Chốt 3 việc ưu tiên trong ngày',
    description: 'Xác định 3 đầu việc quan trọng nhất cần hoàn thành hôm nay.',
    priority: 1,
    targetUnit: 'daily'
  },
  {
    title: 'Viết 3 dòng tổng kết cuối ngày',
    description: 'Ghi lại 3 điều đã làm được hoặc bài học hôm nay.',
    priority: 3,
    targetUnit: 'daily'
  }
]

export const DEFAULT_DAILY_HABITS = [
  {
    title: 'Uống đủ 2L nước mỗi ngày',
    description: 'Thói quen sinh hoạt Daily giúp duy trì sức khỏe.',
    priority: 2,
    targetUnit: 'habit'
  },
  {
    title: 'Giãn cơ buổi sáng / Ngủ đúng giờ',
    description: 'Thói quen sinh hoạt Daily giữ nhịp sinh học ổn định.',
    priority: 2,
    targetUnit: 'habit'
  }
]

/**
 * Đảm bảo user có đủ 5 Daily Task mẫu + 2 Daily Habit mặc định (idempotent theo title).
 */
export const ensureUserDailyDefaults = async (userId) => {
  if (!userId) return { createdCount: 0 }

  const existing = await prisma.quest.findMany({
    where: { userId, deletedAt: null },
    select: { id: true, title: true }
  })
  const existingTitles = new Set(existing.map((q) => q.title.trim().toLowerCase()))

  const missing = [...DEFAULT_DAILY_TASKS, ...DEFAULT_DAILY_HABITS].filter(
    (item) => !existingTitles.has(item.title.trim().toLowerCase())
  )

  if (missing.length === 0) return { createdCount: 0 }

  let createdCount = 0

  for (const item of missing) {
    await prisma.quest.create({
      data: {
        userId,
        goalId: null,
        title: item.title,
        description: item.description,
        type: 'SIMPLE',
        priority: item.priority,
        proofRequirement: 'OPTIONAL',
        targetUnit: item.targetUnit,
        xpReward: DEFAULT_BASE_XP,
        coinReward: DEFAULT_BASE_COIN,
        status: 'ACTIVE'
      }
    })

    createdCount += 1
  }

  return { createdCount }
}
