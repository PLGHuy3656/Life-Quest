import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { liveApiBase } from './isolation'
import { makeUniquePngBuffer } from './proofFixture'

const API = liveApiBase()
const SHOT_DIR = path.resolve(process.cwd(), '..', 'docs', 'integration', 'screenshots', 'merge03b_uat_r1')

async function registerAndLogin(request: APIRequestContext, tag: string) {
  const uniq = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
  const email = `uatr1_${tag}_${uniq}@example.com`
  const username = `uatr1_${tag}_${uniq}`
  const password = 'UatR1Password123!'
  const reg = await request.post(`${API}/auth/register`, { data: { email, username, password } })
  expect(reg.status()).toBe(201)
  const login = await request.post(`${API}/auth/login`, { data: { email, password } })
  expect(login.status()).toBe(200)
  const body = await login.json()
  return {
    id: body.data.user.id as string,
    email,
    username,
    password,
    accessToken: body.data.accessToken as string
  }
}

async function loginInBrowser(page: Page, email: string, password: string) {
  await page.goto('/login')
  await page.locator('#login-email').fill(email)
  await page.locator('#login-password').fill(password)
  await page.getByRole('button', { name: /đăng nhập/i }).click()
  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 20_000 })
}

test.describe('MERGE-03B-UAT-R1 Live End-to-End Acceptance (B-UAT-01..08)', () => {
  test('Habit/Quest sharing, clickable shared cards, Work Hub collab & challenge lifecycle, unread badge, realtime toast & notifications', async ({
    browser,
    request
  }) => {
    test.setTimeout(150_000)

    const probe = await request.get(`${API}/conversations`)
    if (probe.status() === 404) {
      test.skip(true, 'MESSENGER_ENABLED is disabled on target backend')
    }

    mkdirSync(SHOT_DIR, { recursive: true })

    const alice = await registerAndLogin(request, 'alice')
    const bob = await registerAndLogin(request, 'bob')

    // Befriend & create direct conversation
    const reqRes = await request.post(`${API}/friend-requests`, {
      headers: { Authorization: `Bearer ${alice.accessToken}` },
      data: { receiverId: bob.id }
    })
    expect(reqRes.status()).toBe(201)
    const reqId = (await reqRes.json()).data.id as string
    const accRes = await request.post(`${API}/friend-requests/${reqId}/accept`, {
      headers: { Authorization: `Bearer ${bob.accessToken}` }
    })
    expect(accRes.status()).toBe(200)

    const convRes = await request.post(`${API}/conversations/direct`, {
      headers: { Authorization: `Bearer ${alice.accessToken}` },
      data: { targetUserId: bob.id }
    })
    expect(convRes.status()).toBe(200)
    const convId = (await convRes.json()).data.id as string

    // Seed Alice's live Habit (recurring Quest), live Quest (Goal), and live Task
    const habitQ = await request.post(`${API}/quests`, {
      headers: { Authorization: `Bearer ${alice.accessToken}` },
      data: { title: 'Thiền 15 phút mỗi sáng', type: 'SIMPLE', priority: 2 }
    })
    expect(habitQ.status()).toBe(201)
    const habitId = (await habitQ.json()).data.id as string
    const schedRes = await request.post(`${API}/quests/${habitId}/schedules`, {
      headers: { Authorization: `Bearer ${alice.accessToken}` },
      data: {
        scheduleType: 'RECURRING',
        timezone: 'Asia/Ho_Chi_Minh',
        startAt: new Date().toISOString(),
        recurrenceRule: { frequency: 'DAILY', interval: 1, timeOfDay: '07:00' }
      }
    })
    expect(schedRes.status()).toBe(201)

    const goalRes = await request.post(`${API}/goals`, {
      headers: { Authorization: `Bearer ${alice.accessToken}` },
      data: {
        title: 'Chinh phục IELTS 7.5',
        startDate: new Date().toISOString(),
        dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
      }
    })
    expect(goalRes.status()).toBe(201)
    const goalId = (await goalRes.json()).data.id as string

    const taskRes = await request.post(`${API}/quests`, {
      headers: { Authorization: `Bearer ${alice.accessToken}` },
      data: { title: 'Chạy bộ 5km cuối tuần', type: 'SIMPLE', priority: 2 }
    })
    expect(taskRes.status()).toBe(201)
    const taskId = (await taskRes.json()).data.id as string

    const ctxA = await browser.newContext({ viewport: { width: 1366, height: 860 } })
    const ctxB = await browser.newContext({ viewport: { width: 1366, height: 860 } })
    const pageA = await ctxA.newPage()
    const pageB = await ctxB.newPage()

    try {
      await loginInBrowser(pageA, alice.email, alice.password)
      await loginInBrowser(pageB, bob.email, bob.password)

      // Keep Bob on /work so we can verify B-UAT-06 (Realtime Toast) & B-UAT-08 (Header Unread Badge)
      await pageB.goto('/work')
      await expect(pageB.getByTestId('work-task-page')).toBeVisible({ timeout: 15_000 })

      // 1. B-UAT-01: Dedicated Habit Detail Sharing (NO "chờ Backend" placeholder!)
      await pageA.goto('/work/habits')
      await expect(pageA.getByText('Thiền 15 phút mỗi sáng').first()).toBeVisible({ timeout: 15_000 })
      await pageA.getByText('Thiền 15 phút mỗi sáng').first().click()
      await expect(pageA.getByTestId('habit-detail-modal')).toBeVisible({ timeout: 10_000 })
      await pageA.getByTestId('habit-detail-share-btn').click()
      await expect(pageA.getByTestId('live-task-share-modal')).toBeVisible({ timeout: 10_000 })
      await pageA.screenshot({ path: path.join(SHOT_DIR, '01-habit-detail-live-share.png') })
      await pageA.getByTestId('live-task-share-submit').click()
      await expect(pageA.getByTestId('live-task-share-feedback')).toBeVisible({ timeout: 10_000 })

      // 2. B-UAT-02: Quest Detail Sharing
      await pageA.goto(`/work/quests/${goalId}`)
      await expect(pageA.getByTestId('quest-detail-share-btn')).toBeVisible({ timeout: 15_000 })
      await pageA.getByTestId('quest-detail-share-btn').click()
      await expect(pageA.getByTestId('live-task-share-modal')).toBeVisible({ timeout: 10_000 })
      await pageA.screenshot({ path: path.join(SHOT_DIR, '02-quest-detail-live-share.png') })
      await pageA.getByTestId('live-task-share-submit').click()
      await expect(pageA.getByTestId('live-task-share-feedback')).toBeVisible({ timeout: 10_000 })

      // 3. B-UAT-06 & B-UAT-08: Bob on /work sees Global Messenger Unread Badge + Realtime Incoming Toast
      await expect(pageB.getByTestId('header-messenger-unread-badge')).toBeVisible({ timeout: 15_000 })
      await expect(pageB.getByTestId('incoming-message-toast')).toBeVisible({ timeout: 15_000 })
      await pageB.screenshot({ path: path.join(SHOT_DIR, '03-bob-unread-badge-and-toast.png') })

      // 4. B-UAT-03: Bob opens Messenger, unread clears, Bob clicks "Xem chi tiết" on shared Quest card
      await pageB.getByTestId('incoming-message-toast').click()
      await expect(pageB.getByTestId('messenger-chat-panel')).toBeVisible({ timeout: 15_000 })
      await expect(pageB.getByTestId('activity-card-open-detail').last()).toBeVisible({ timeout: 15_000 })
      await pageB.getByTestId('activity-card-open-detail').last().click()
      await expect(pageB.getByTestId('shared-activity-detail-modal')).toBeVisible({ timeout: 10_000 })
      await expect(pageB.getByTestId('shared-activity-detail-modal')).toContainText('Chinh phục IELTS 7.5')
      await pageB.screenshot({ path: path.join(SHOT_DIR, '04-clickable-shared-card-detail.png') })

      // 5. B-UAT-04, B-UAT-05 & B-UAT-07: Collaboration & Duo Challenge -> Persisted Notification -> Work Hub Acceptance & Execution -> Synced Progress
      const colRes = await request.post(`${API}/collaboration/invitations`, {
        headers: { Authorization: `Bearer ${alice.accessToken}` },
        data: { conversationId: convId, sourceQuestId: taskId, inviteeIds: [bob.id] }
      })
      expect(colRes.status()).toBe(201)

      const chRes = await request.post(`${API}/collaboration/challenges`, {
        headers: { Authorization: `Bearer ${alice.accessToken}` },
        data: {
          conversationId: convId,
          mode: 'DUO',
          name: 'Thách đấu 5km cuối tuần',
          sourceQuestId: taskId,
          targetCount: 3,
          startAt: new Date().toISOString(),
          endAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          inviteeIds: [bob.id]
        }
      })
      expect(chRes.status()).toBe(201)

      // Verify Notification V1 persisted business notifications for Bob (wait briefly for async eventBus persistence)
      await expect
        .poll(
          async () => {
            const notifRes = await request.get(`${API}/notifications`, {
              headers: { Authorization: `Bearer ${bob.accessToken}` }
            })
            if (notifRes.status() !== 200) return []
            const notifs = (await notifRes.json()).data as Array<{ type: string }>
            return notifs.map((n) => n.type)
          },
          { timeout: 10_000 }
        )
        .toEqual(
          expect.arrayContaining([
            'collaboration.activity_shared',
            'collaboration.invited',
            'collaboration.duo_created'
          ])
        )

      // Bob opens /work -> sees ONLY Task Collaboration natively (NOT Duo Challenge!) -> accepts Task collab!
      await pageB.goto('/work')
      await expect(pageB.getByTestId('work-task-pending-collabs')).toBeVisible({ timeout: 15_000 })
      await expect(pageB.getByTestId('work-task-page').getByText('Thách đấu 5km cuối tuần')).toHaveCount(0)
      await pageB.getByTestId('work-collab-accept').click()
      await expect(pageB.getByTestId('task-collab-badge').first()).toBeVisible({ timeout: 15_000 })

      // Bob opens /work/habits -> sees Duo Challenge natively -> accepts Duo Challenge!
      await pageB.goto('/work/habits')
      await expect(pageB.getByTestId('habit-challenges-section')).toBeVisible({ timeout: 15_000 })
      await pageB.getByTestId('habit-challenge-accept').click()
      await expect(pageB.getByTestId('habit-challenge-execute-btn')).toBeVisible({ timeout: 15_000 })

      // Bob opens his accepted Task collaboration card in /work -> navigates to his OWN participantQuestId!
      await pageB.goto('/work')
      await pageB.getByTestId('task-card').filter({ hasText: 'Chạy bộ 5km cuối tuần' }).first().getByRole('button', { name: /Mở chi tiết/i }).click()
      await pageB.waitForURL(/\/work\/tasks\//, { timeout: 15_000 })
      const bobQuestId = pageB.url().split('/work/tasks/')[1].split('?')[0]

      // Complete Bob's own execution via real API with proof
      const exRes = await request.post(`${API}/executions`, {
        headers: { Authorization: `Bearer ${bob.accessToken}` },
        data: { questId: bobQuestId }
      })
      expect(exRes.status()).toBe(201)
      const exId = (await exRes.json()).data.id as string
      expect((await request.post(`${API}/executions/${exId}/start`, { headers: { Authorization: `Bearer ${bob.accessToken}` } })).status()).toBe(200)
      expect(
        (
          await request.put(`${API}/media/executions/${exId}/proof`, {
            headers: { Authorization: `Bearer ${bob.accessToken}`, 'Content-Type': 'image/png' },
            data: makeUniquePngBuffer(`bob-collab-${Date.now()}`)
          })
        ).status()
      ).toBe(200)
      expect((await request.post(`${API}/executions/${exId}/complete`, { headers: { Authorization: `Bearer ${bob.accessToken}` }, data: {} })).status()).toBe(200)

      // Bob completed his Task -> open "Hoàn thành" filter to see his completed Task card with updated collaboration progress (1 lượt chung)!
      await pageB.goto('/work')
      await pageB.getByRole('button', { name: /^Hoàn thành/i }).click()
      await expect(pageB.getByTestId('task-collab-badge').first()).toContainText('1 lượt chung', { timeout: 15_000 })
      await pageB.screenshot({ path: path.join(SHOT_DIR, '05-work-hub-collab-challenge-progress.png') })

      // Alice still has her Task open -> sees updated collaboration progress (1 lượt chung) directly on /work!
      await pageA.goto('/work')
      await expect(pageA.getByTestId('task-collab-badge').first()).toContainText('1 lượt chung', { timeout: 15_000 })
    } finally {
      await ctxA.close()
      await ctxB.close()
    }
  })
})
