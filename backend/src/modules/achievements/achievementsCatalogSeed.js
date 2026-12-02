import prisma from '../../config/database.js'

/**
 * Authoritative Achievement Definitions backed 100% by real persisted PostgreSQL data.
 *
 * Conservative Reward Policy (INT-01H):
 * - All definitions have `rewardXp: 0, rewardCoin: 0` unless an explicitly approved SRS reward
 *   is configured, ensuring zero invented reward inflation and zero silent retroactive XP/Coin grants.
 */
export const ACHIEVEMENT_DEFINITIONS = [
  {
    code: 'FIRST_TASK_COMPLETED',
    name: 'Bước chân đầu tiên',
    description: 'Hoàn thành nhiệm vụ đầu tiên của bạn trong LifeQuest.',
    type: 'TASK',
    isHidden: false,
    conditionConfig: { metric: 'COMPLETED_TASKS', target: 1, tier: 'Đồng', tone: 'teal' },
    rewardXp: 0,
    rewardCoin: 0
  },
  {
    code: 'TASK_FINISHER_5',
    name: 'Người hoàn thành bền bỉ',
    description: 'Hoàn thành tổng cộng 5 lượt nhiệm vụ hoặc thói quen.',
    type: 'TASK',
    isHidden: false,
    conditionConfig: { metric: 'COMPLETED_TASKS', target: 5, tier: 'Bạc', tone: 'teal' },
    rewardXp: 0,
    rewardCoin: 0
  },
  {
    code: 'HABIT_CONSISTENCY_3',
    name: 'Nhịp điệu thói quen',
    description: 'Hoàn thành 3 lượt thói quen định kỳ.',
    type: 'HABIT',
    isHidden: false,
    conditionConfig: { metric: 'COMPLETED_HABITS', target: 3, tier: 'Đồng', tone: 'orange' },
    rewardXp: 0,
    rewardCoin: 0
  },
  {
    code: 'QUEST_VOYAGER_1',
    name: 'Chinh phục Quest',
    description: 'Hoàn thành ít nhất 1 Quest mục tiêu lớn.',
    type: 'QUEST',
    isHidden: false,
    conditionConfig: { metric: 'COMPLETED_GOALS', target: 1, tier: 'Vàng', tone: 'gold' },
    rewardXp: 0,
    rewardCoin: 0
  },
  {
    code: 'STREAK_KEEPER_3',
    name: 'Ngọn lửa 3 ngày',
    description: 'Đạt chuỗi duy trì cá nhân liên tiếp 3 ngày.',
    type: 'STREAK',
    isHidden: false,
    conditionConfig: { metric: 'LONGEST_STREAK', target: 3, tier: 'Bạc', tone: 'orange' },
    rewardXp: 0,
    rewardCoin: 0
  },
  {
    code: 'STREAK_MASTER_7',
    name: 'Chiến binh tuần lễ',
    description: 'Đạt chuỗi duy trì cá nhân liên tiếp 7 ngày.',
    type: 'STREAK',
    isHidden: false,
    conditionConfig: { metric: 'LONGEST_STREAK', target: 7, tier: 'Vàng', tone: 'orange' },
    rewardXp: 0,
    rewardCoin: 0
  },
  {
    code: 'SOCIAL_STREAK_ACTIVE',
    name: 'Chuỗi đồng hành',
    description: 'Kích hoạt ít nhất 1 Social Streak cùng bạn bè trong Messenger.',
    type: 'SOCIAL_STREAK',
    isHidden: false,
    conditionConfig: { metric: 'ACTIVE_SOCIAL_STREAKS', target: 1, tier: 'Bạc', tone: 'navy' },
    rewardXp: 0,
    rewardCoin: 0
  },
  {
    code: 'COMPANION_PARTICIPANT',
    name: 'Bạn đồng hành đích thực',
    description: 'Tham gia ít nhất 1 hoạt động đồng hành hoặc thách đấu Duo/Nhóm.',
    type: 'COLLABORATION',
    isHidden: false,
    conditionConfig: { metric: 'COLLAB_OR_CHALLENGE_COUNT', target: 1, tier: 'Đồng', tone: 'navy' },
    rewardXp: 0,
    rewardCoin: 0
  },
  {
    code: 'FOX_STYLIST_1',
    name: 'Nhà tạo mẫu Fox',
    description: 'Sở hữu món trang phục đầu tiên cho Fox trong Cửa hàng.',
    type: 'WARDROBE',
    isHidden: false,
    conditionConfig: { metric: 'OWNED_COSMETICS', target: 1, tier: 'Đồng', tone: 'gold' },
    rewardXp: 0,
    rewardCoin: 0
  },
  {
    code: 'PROOF_PHOTOGRAPHER_3',
    name: 'Người lưu giữ khoảnh khắc',
    description: 'Ghi nhận 3 ảnh minh chứng hoàn thành nhiệm vụ.',
    type: 'PROOF',
    isHidden: false,
    conditionConfig: { metric: 'PROOF_PHOTOS', target: 3, tier: 'Bạc', tone: 'teal' },
    rewardXp: 0,
    rewardCoin: 0
  }
]

let achievementsSeededPromise = null

export async function ensureAchievementsSeeded(db = prisma) {
  if (db === prisma && achievementsSeededPromise) {
    return await achievementsSeededPromise
  }
  const run = async () => {
    for (const def of ACHIEVEMENT_DEFINITIONS) {
      await db.achievement.upsert({
        where: { code: def.code },
        create: {
          code: def.code,
          name: def.name,
          description: def.description,
          type: def.type,
          isHidden: def.isHidden,
          conditionConfig: def.conditionConfig,
          rewardXp: def.rewardXp,
          rewardCoin: def.rewardCoin,
          isActive: true
        },
        update: {
          name: def.name,
          description: def.description,
          type: def.type,
          conditionConfig: def.conditionConfig
        }
      })
    }
  }
  if (db === prisma) {
    achievementsSeededPromise = run().catch((err) => {
      achievementsSeededPromise = null
      throw err
    })
    return await achievementsSeededPromise
  }
  return await run()
}

export function resetAchievementsSeedCache() {
  achievementsSeededPromise = null
}
