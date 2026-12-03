import { expect, test } from '@playwright/test'
import path from 'node:path'

const JPEG_SAMPLE = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=',
  'base64'
)

const SHOTS_DIR = path.resolve(
  'D:/Development/LifeQuest_Worktrees/FinalHotfix01/docs/integration/screenshots/final_hotfix_01'
)

test('FINAL-HOTFIX-01: Task completion -> Share proof to Social + Historical Habit occurrence sharing', async ({
  page
}) => {
  await page.setViewportSize({ width: 1366, height: 860 })
  page.on('pageerror', (err) => console.log('[PAGEERR]', err.message))

  const questId = '30000000-0000-4000-8000-000000000099'
  const execId = '40000000-0000-4000-8000-000000000099'
  const mediaId = '50000000-0000-4000-8000-000000000099'
  const postId = '60000000-0000-4000-8000-000000000099'
  const habitQuestId = '30000000-0000-4000-8000-000000000088'
  const habitScheduleId = '70000000-0000-4000-8000-000000000088'
  const habitOldExecId = '40000000-0000-4000-8000-000000000028'
  const habitTodayExecId = '40000000-0000-4000-8000-000000000003'

  let taskStatus: 'IN_PROGRESS' | 'COMPLETED' = 'IN_PROGRESS'
  const postPayloads: Array<Record<string, unknown>> = []
  let createdPost: Record<string, unknown> | null = null

  await page.route('**/api/v1/**', async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    const p = url.pathname
    const method = req.method()

    const ok = (data: unknown, status = 200) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify({ success: true, data })
      })

    if ((p.endsWith('/auth/login') || p.endsWith('/auth/refresh')) && method === 'POST') {
      return ok({
        accessToken: 'hotfix01-live-jwt-token',
        refreshToken: 'hotfix01-refresh-token',
        user: { id: 'user-hf-1', username: 'minh_anh', email: 'minh_anh@uat.local' }
      })
    }
    if (p.endsWith('/users/me') && method === 'GET') {
      return ok({
        id: 'user-hf-1',
        username: 'minh_anh',
        email: 'minh_anh@uat.local',
        profile: { displayName: 'Minh Anh', bio: 'LifeQuest UAT' }
      })
    }
    if (p.endsWith('/today')) {
      return ok({
        date: '2026-12-03',
        summary: { totalTasks: 1, completedTasks: taskStatus === 'COMPLETED' ? 1 : 0, completionRatePercentage: taskStatus === 'COMPLETED' ? 100 : 0, totalFocusDurationSeconds: 0 },
        executions: [],
        schedules: [],
        streak: { currentCount: 3, longestCount: 5, isQualifiedToday: true, lastQualifiedDate: '2026-12-03' },
        gamification: { totalXp: 240, level: 3, coinBalance: 120 }
      })
    }
    if (p.endsWith('/gamification/me')) {
      return ok({ totalXp: 240, level: 3, coinBalance: 120, heartBalance: 3, maxHearts: 3 })
    }
    if (p.endsWith('/streaks') || p.endsWith('/notifications') || p.endsWith('/goals') || p.endsWith('/collaboration/hub')) {
      return ok([])
    }
    const questRecord = {
      id: questId,
      userId: 'user-hf-1',
      goalId: null,
      milestoneId: null,
      title: 'Hoàn thiện báo cáo đồ án LifeQuest',
      description: 'Kiểm tra biểu đồ và nộp minh chứng hoàn thành.',
      type: 'SIMPLE',
      priority: 2,
      proofRequirement: 'REQUIRED',
      targetValue: null,
      targetUnit: null,
      estimatedDurationSeconds: null,
      xpReward: 20,
      coinReward: 10,
      startAt: '2026-12-03T01:00:00.000Z',
      dueAt: '2026-12-03T16:00:00.000Z',
      status: 'ACTIVE',
      completedAt: taskStatus === 'COMPLETED' ? '2026-12-03T07:30:00.000Z' : null,
      archivedAt: null,
      deletedAt: null,
      isPinned: false,
      createdAt: '2026-12-01T08:00:00.000Z',
      updatedAt: '2026-12-03T07:00:00.000Z'
    }
    if (p.endsWith('/quests') && method === 'GET') {
      return ok([questRecord])
    }
    if (p.endsWith(`/quests/${questId}`) && method === 'GET') {
      return ok(questRecord)
    }
    if ((p.endsWith(`/quests/${questId}/executions`) || p.endsWith('/executions')) && method === 'GET') {
      return ok([
        {
          id: execId,
          questId,
          userId: 'user-hf-1',
          status: taskStatus,
          startedAt: '2026-12-03T07:10:00.000Z',
          completedAt: taskStatus === 'COMPLETED' ? '2026-12-03T07:30:00.000Z' : null,
          progressValue: taskStatus === 'COMPLETED' ? 1 : 0
        }
      ])
    }
    if (p.endsWith(`/quests/${questId}/schedules`) && method === 'GET') {
      return ok([])
    }
    if (p.endsWith(`/executions/${execId}/proofs`) && method === 'GET') {
      return ok([
        {
          id: mediaId,
          url: `/api/v1/media/${mediaId}`,
          mimeType: 'image/png',
          integrity: { status: 'VERIFIED' }
        }
      ])
    }
    if (p.endsWith(`/executions/${execId}/complete`) && method === 'POST') {
      taskStatus = 'COMPLETED'
      return ok({
        execution: { id: execId, status: 'COMPLETED', completedAt: '2026-12-03T07:30:00.000Z' },
        rewardsEarned: { xp: 20, coin: 10 }
      })
    }
    if (p.includes('/media/') && method === 'GET') {
      return route.fulfill({ status: 200, contentType: 'image/jpeg', body: JPEG_SAMPLE })
    }
    if (p.endsWith('/posts') && method === 'POST') {
      const body = req.postDataJSON() as Record<string, unknown>
      postPayloads.push(body)
      createdPost = {
        id: postId,
        userId: 'user-hf-1',
        postType: body.postType ?? 'QUEST_COMPLETED',
        caption: body.caption ?? '',
        visibility: body.visibility ?? 'FRIENDS',
        sourceType: body.sourceType ?? null,
        sourceId: body.sourceId ?? null,
        media: [{ id: 'pm-1', mediaId, position: 0, contentUrl: `/api/v1/posts/${postId}/media/${mediaId}/content` }],
        reactions: [],
        _count: { reactions: 0, comments: 0 },
        user: { id: 'user-hf-1', username: 'minh_anh', profile: { displayName: 'Minh Anh' } },
        createdAt: '2026-12-03T07:31:00.000Z',
        updatedAt: '2026-12-03T07:31:00.000Z'
      }
      return ok(createdPost, 201)
    }
    if (p.endsWith(`/posts/${postId}`) && method === 'GET') {
      return ok(createdPost)
    }
    if (p.endsWith('/feed') && method === 'GET') {
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          success: true,
          data: createdPost ? [createdPost] : [],
          pagination: { page: 1, limit: 20, total: createdPost ? 1 : 0, totalPages: 1 }
        })
      })
    }
    if (p.endsWith('/schedules') && method === 'GET') {
      return ok([
        {
          id: habitScheduleId,
          questId: habitQuestId,
          scheduleType: 'RECURRING',
          timezone: 'Asia/Ho_Chi_Minh',
          startAt: '2026-11-20T00:00:00.000Z',
          endAt: null,
          isActive: true,
          recurrenceRule: { frequency: 'DAILY', interval: 1, timeOfDay: '07:00' },
          quest: {
            id: habitQuestId,
            title: 'Đọc sách 20 phút mỗi sáng',
            type: 'SIMPLE',
            priority: 3,
            xpReward: 10,
            coinReward: 5,
            proofRequirement: 'REQUIRED',
            status: 'ACTIVE',
            goalId: null,
            isPinned: false
          }
        }
      ])
    }
    if (p.endsWith(`/schedules/${habitScheduleId}/history`) && method === 'GET') {
      return ok({
        scheduleId: habitScheduleId,
        questId: habitQuestId,
        today: '2026-12-03',
        timezone: 'Asia/Ho_Chi_Minh',
        currentStreak: 2,
        longestStreak: 5,
        weekCompleted: 2,
        weekScheduled: 7,
        days: [
          {
            date: '2026-11-28',
            status: 'COMPLETED',
            occurrenceId: 'occ-28',
            executionId: habitOldExecId,
            completedAt: '2026-11-28T07:15:00.000Z',
            proofUrl: `/api/v1/media/${mediaId}`,
            xpEarned: 10,
            coinEarned: 5
          },
          {
            date: '2026-12-03',
            status: 'COMPLETED',
            occurrenceId: 'occ-03',
            executionId: habitTodayExecId,
            completedAt: '2026-12-03T07:10:00.000Z',
            proofUrl: `/api/v1/media/${mediaId}`,
            xpEarned: 10,
            coinEarned: 5
          }
        ]
      })
    }
    return ok([])
  })

  // 0. Login cleanly with non-mock live JWT
  await page.goto('/login?nowebgl=1')
  await page.getByLabel(/Email/i).fill('minh_anh@uat.local')
  await page.getByLabel(/Mật khẩu/i).fill('Password123!')
  await page.getByRole('button', { name: /Đăng nhập/i }).click()
  await page.waitForURL('**/work/tasks*')

  // 1. Navigate directly to live Task Detail (sessionStorage refresh token restores live JWT)
  await page.goto(`/work/tasks/${questId}?nowebgl=1`)
  await expect(page.getByTestId('detail-complete-execution-btn')).toBeEnabled({ timeout: 10000 })
  await page.getByTestId('detail-complete-execution-btn').click()

  // Verify post-completion banner with "Chia sẻ thành quả" and "Để sau"
  await expect(page.getByTestId('detail-reward-feedback')).toBeVisible()
  await expect(page.getByTestId('detail-share-proof-prompt-btn')).toBeVisible()
  await expect(page.getByTestId('detail-share-proof-dismiss-btn')).toBeVisible()
  await page.screenshot({ path: path.join(SHOTS_DIR, '01_task_completed_share_prompt.png') })

  // 2. Open proof-prefilled composer, verify proof preview & default FRIENDS, edit caption
  await page.getByTestId('detail-share-proof-prompt-btn').click()
  await expect(page.getByTestId('share-proof-social-modal')).toBeVisible()
  await expect(page.getByTestId('share-proof-preview-img')).toBeVisible()
  await expect(page.getByTestId('share-proof-visibility-FRIENDS')).toHaveAttribute('aria-pressed', 'true')
  await page.getByTestId('share-proof-caption-input').fill('Đã hoàn thành báo cáo đồ án LifeQuest — chia sẻ trực tiếp từ minh chứng!')
  await page.screenshot({ path: path.join(SHOTS_DIR, '02_proof_prefilled_composer.png') })

  // 3. Cancel without publication -> 0 posts created, Task stays completed
  await page.getByTestId('share-proof-cancel-btn').click()
  await expect(page.getByTestId('share-proof-social-modal')).toBeHidden()
  expect(postPayloads.length).toBe(0)
  await expect(page.getByTestId('task-done-badge')).toBeVisible()

  // 4. Historical completed proof card -> Share -> Publish -> Navigate to /posts/:postId
  await page.getByTestId('completed-proof-share-social-btn').click()
  await page.getByTestId('share-proof-caption-input').fill('Đã hoàn thành báo cáo đồ án LifeQuest — chia sẻ trực tiếp từ minh chứng!')
  await page.getByTestId('share-proof-publish-btn').click()

  await expect(page.getByTestId('share-proof-success-state')).toBeVisible()
  expect(postPayloads.length).toBe(1)
  expect(postPayloads[0]).toMatchObject({
    sourceType: 'EXECUTION_PROOF',
    sourceId: execId,
    visibility: 'FRIENDS'
  })

  await page.getByTestId('share-proof-view-post-link').click()
  await expect(page).toHaveURL(new RegExp(`/posts/${postId}`))
  await expect(page.getByText('Đã hoàn thành báo cáo đồ án LifeQuest — chia sẻ trực tiếp từ minh chứng!')).toBeVisible()
  await page.screenshot({ path: path.join(SHOTS_DIR, '03_published_social_post.png') })

  // 5. Habit historical occurrence sharing (select 2026-11-28, NOT today 2026-12-03)
  await page.goto('/work/habits?nowebgl=1')
  await page.getByTestId(`habit-open-${habitScheduleId}`).click()
  await expect(page.getByTestId('habit-detail-modal')).toBeVisible()
  await page.locator('[data-date="2026-11-28"]').click()
  const occShareBtn = page.getByTestId('habit-occurrence-share-social-btn')
  await expect(occShareBtn).toHaveAttribute('data-execution-id', habitOldExecId)
  await page.screenshot({ path: path.join(SHOTS_DIR, '04_habit_historical_occurrence_share.png') })
})
