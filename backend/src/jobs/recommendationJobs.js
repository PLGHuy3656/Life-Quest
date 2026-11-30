import prisma from '../config/database.js'
import { recommendationsService } from '../modules/recommendations/recommendationsService.js'

/**
 * Cron 06:00 hằng ngày (Nhánh 5B):
 * Quét các user ACTIVE có hoạt động trong 30 ngày gần nhất với allowMockFallback=false
 * để chuẩn bị sẵn gợi ý đầu ngày mà không xả dữ liệu giả vào DB production.
 */
export const runDailyRecommendationJob = async (now = new Date()) => {
  const activeCutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)

  const activeUsers = await prisma.user.findMany({
    where: {
      status: 'ACTIVE',
      deletedAt: null,
      OR: [
        { lastLoginAt: { gte: activeCutoff } },
        { executions: { some: { createdAt: { gte: activeCutoff } } } }
      ]
    },
    select: { id: true },
    take: 500
  })

  let processed = 0
  let generatedTotal = 0
  let failed = 0

  for (const user of activeUsers) {
    try {
      const result = await recommendationsService.refreshRecommendations(user.id, { isCron: true })
      processed += 1
      generatedTotal += result.recommendations.length
    } catch {
      failed += 1
    }
  }

  return {
    scannedUsers: activeUsers.length,
    processed,
    generatedTotal,
    failed
  }
}
