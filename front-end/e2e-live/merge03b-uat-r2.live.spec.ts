import path from 'node:path'
import { mkdirSync } from 'node:fs'
import { expect, type APIRequestContext, type Page } from '@playwright/test'
import { liveApiBase, liveTest as test } from './isolation'
import { makeUniquePngBuffer } from './proofFixture'

const API = liveApiBase()
const SHOT_DIR = path.resolve(process.cwd(), '../docs/integration/screenshots/merge03b_uat_r2')

interface AuthUser {
  id: string
  email: string
  username: string
  password: string
  accessToken: string
}

async function registerAndLogin(request: APIRequestContext, prefix: string): Promise<AuthUser> {
  const uniq = `${Date.now().toString(36).slice(-5)}${Math.random().toString(36).slice(2, 6)}`
  const email = `${prefix}_${uniq}@example.com`
  const username = `u2_${prefix}_${uniq}`
  const password = 'Password123!'
  const reg = await request.post(`${API}/auth/register`, { data: { email, username, password } })
  if (reg.status() !== 201) {
    throw new Error(`Register failed (${reg.status()}): ${await reg.text()}`)
  }
  const login = await request.post(`${API}/auth/login`, { data: { email, password } })
  expect(login.status()).toBe(200)
  const body = await login.json()
  return { id: body.data.user.id, email, username, password, accessToken: body.data.accessToken }
}

async function loginInBrowser(page: Page, email: string, password: string) {
  await page.goto('/login')
  await page.locator('#login-email').fill(email)
  await page.locator('#login-password').fill(password)
  await page.getByRole('button', { name: /đăng nhập/i }).click()
  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 20_000 })
}

async function befriend(request: APIRequestContext, a: AuthUser, b: AuthUser) {
  const r = await request.post(`${API}/friend-requests`, {
    headers: { Authorization: `Bearer ${a.accessToken}` },
    data: { receiverId: b.id }
  })
  expect(r.status()).toBe(201)
  const reqId = (await r.json()).data.id as string
  const acc = await request.post(`${API}/friend-requests/${reqId}/accept`, {
    headers: { Authorization: `Bearer ${b.accessToken}` }
  })
  expect(acc.status()).toBe(200)
}

async function completeQuestWithProof(request: APIRequestContext, token: string, questId: string, tag: string) {
  const exRes = await request.post(`${API}/executions`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { questId }
  })
  expect(exRes.status()).toBe(201)
  const exId = (await exRes.json()).data.id as string
  expect((await request.post(`${API}/executions/${exId}/start`, { headers: { Authorization: `Bearer ${token}` } })).status()).toBe(200)
  expect(
    (
      await request.put(`${API}/media/executions/${exId}/proof`, {
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'image/png' },
        data: makeUniquePngBuffer(`${tag}-${Date.now()}`)
      })
    ).status()
  ).toBe(200)
  expect((await request.post(`${API}/executions/${exId}/complete`, { headers: { Authorization: `Bearer ${token}` }, data: {} })).status()).toBe(200)
}

test.describe('MERGE-03B-UAT-R2 Native Work Hub Domain Placement', () => {
  test('Task, Habit/Challenges, Quest/GroupQuest native placement, participant detail ACL, progress sync, Calendar & 8 screenshots', async ({
    browser,
    request
  }) => {
    test.setTimeout(180_000)

    const probe = await request.get(`${API}/conversations`)
    if (probe.status() === 404) {
      test.skip(true, 'MESSENGER_ENABLED is disabled on target backend')
    }

    mkdirSync(SHOT_DIR, { recursive: true })

    const alice = await registerAndLogin(request, 'alice')
    const bob = await registerAndLogin(request, 'bob')
    const charlie = await registerAndLogin(request, 'charlie')

    await befriend(request, alice, bob)
    await befriend(request, alice, charlie)

    // Direct conversation Alice <-> Bob
    const directRes = await request.post(`${API}/conversations/direct`, {
      headers: { Authorization: `Bearer ${alice.accessToken}` },
      data: { targetUserId: bob.id }
    })
    expect(directRes.status()).toBe(200)
    const directConvId = (await directRes.json()).data.id as string

    // Group conversation Alice + Bob + Charlie
    const groupRes = await request.post(`${API}/conversations/group`, {
      headers: { Authorization: `Bearer ${alice.accessToken}` },
      data: { name: 'Nhóm Bứt Phá 2026', memberIds: [bob.id, charlie.id] }
    })
    expect(groupRes.status()).toBe(201)
    const groupBody = (await groupRes.json()).data as {
      conversation: { id: string }
      invitations: Array<{ id: string; recipientId: string }>
    }
    const groupConvId = groupBody.conversation.id

    // Bob and Charlie accept group invitations
    for (const user of [bob, charlie]) {
      const inv = groupBody.invitations.find((i) => i.recipientId === user.id)
      expect(inv).toBeTruthy()
      const acc = await request.post(`${API}/conversations/invitations/${inv!.id}/respond`, {
        headers: { Authorization: `Bearer ${user.accessToken}` },
        data: { accept: true }
      })
      expect(acc.status()).toBe(200)
    }

    // Seed Bob's own Personal Habit & Personal Quest so screenshots show Personal + Shared side by side
    const bobPersonalHabit = await request.post(`${API}/quests`, {
      headers: { Authorization: `Bearer ${bob.accessToken}` },
      data: { title: 'Uống 2 lít nước mỗi ngày', type: 'SIMPLE', priority: 2 }
    })
    expect(bobPersonalHabit.status()).toBe(201)
    const bobHabitId = (await bobPersonalHabit.json()).data.id as string
    expect(
      (
        await request.post(`${API}/quests/${bobHabitId}/schedules`, {
          headers: { Authorization: `Bearer ${bob.accessToken}` },
          data: {
            scheduleType: 'RECURRING',
            timezone: 'Asia/Ho_Chi_Minh',
            startAt: new Date().toISOString(),
            recurrenceRule: { frequency: 'DAILY', interval: 1, timeOfDay: '08:00' }
          }
        })
      ).status()
    ).toBe(201)

    const bobPersonalGoal = await request.post(`${API}/goals`, {
      headers: { Authorization: `Bearer ${bob.accessToken}` },
      data: {
        title: 'Hoàn thiện hồ sơ kỹ sư cá nhân',
        startDate: new Date().toISOString(),
        dueDate: new Date(Date.now() + 21 * 24 * 60 * 60 * 1000).toISOString()
      }
    })
    expect(bobPersonalGoal.status()).toBe(201)

    // Seed Alice's 5 domain items:
    // (1) Task Collaboration (plain Task)
    const aliceTaskRes = await request.post(`${API}/quests`, {
      headers: { Authorization: `Bearer ${alice.accessToken}` },
      data: { title: 'Tổng hợp tài liệu Sprint 04', type: 'SIMPLE', priority: 2 }
    })
    expect(aliceTaskRes.status()).toBe(201)
    const aliceTaskId = (await aliceTaskRes.json()).data.id as string

    // (2) Habit Collaboration (recurring Quest -> appears in Habit & Calendar!)
    const aliceHabitRes = await request.post(`${API}/quests`, {
      headers: { Authorization: `Bearer ${alice.accessToken}` },
      data: { title: 'Đọc sách 20 phút buổi tối', type: 'SIMPLE', priority: 2 }
    })
    expect(aliceHabitRes.status()).toBe(201)
    const aliceHabitId = (await aliceHabitRes.json()).data.id as string
    expect(
      (
        await request.post(`${API}/quests/${aliceHabitId}/schedules`, {
          headers: { Authorization: `Bearer ${alice.accessToken}` },
          data: {
            scheduleType: 'RECURRING',
            timezone: 'Asia/Ho_Chi_Minh',
            startAt: new Date().toISOString(),
            recurrenceRule: { frequency: 'DAILY', interval: 1, timeOfDay: '21:00' }
          }
        })
      ).status()
    ).toBe(201)

    // (3) 1:1 Quest Collaboration Goal (Direct) + Milestone
    const directGoalRes = await request.post(`${API}/goals`, {
      headers: { Authorization: `Bearer ${alice.accessToken}` },
      data: {
        title: 'Đồng hành luyện thi IELTS 7.5',
        description: 'Hành trình 1:1 cùng bạn thân ôn tập mỗi ngày.',
        startDate: new Date().toISOString(),
        dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
      }
    })
    expect(directGoalRes.status()).toBe(201)
    const directGoalId = (await directGoalRes.json()).data.id as string
    expect(
      (
        await request.post(`${API}/goals/${directGoalId}/milestones`, {
          headers: { Authorization: `Bearer ${alice.accessToken}` },
          data: { title: 'Chặng 1: Listening & Reading cơ bản' }
        })
      ).ok()
    ).toBe(true)

    // (4) Cooperative Group Quest Goal (Group) + Milestone
    const groupGoalRes = await request.post(`${API}/goals`, {
      headers: { Authorization: `Bearer ${alice.accessToken}` },
      data: {
        title: 'Chiến dịch chạy bộ 100km nhóm',
        description: 'Cả nhóm cùng đóng góp số lượt chạy mỗi tuần.',
        startDate: new Date().toISOString(),
        dueDate: new Date(Date.now() + 25 * 24 * 60 * 60 * 1000).toISOString()
      }
    })
    expect(groupGoalRes.status()).toBe(201)
    const groupGoalId = (await groupGoalRes.json()).data.id as string
    expect(
      (
        await request.post(`${API}/goals/${groupGoalId}/milestones`, {
          headers: { Authorization: `Bearer ${alice.accessToken}` },
          data: { title: 'Chặng khởi động 30km đầu tiên' }
        })
      ).ok()
    ).toBe(true)

    // Send invitations from Alice:
    // 1. Task Collab -> Bob
    expect(
      (
        await request.post(`${API}/collaboration/invitations`, {
          headers: { Authorization: `Bearer ${alice.accessToken}` },
          data: { conversationId: directConvId, sourceQuestId: aliceTaskId, inviteeIds: [bob.id] }
        })
      ).status()
    ).toBe(201)

    // 2. Habit Collab -> Bob
    expect(
      (
        await request.post(`${API}/collaboration/invitations`, {
          headers: { Authorization: `Bearer ${alice.accessToken}` },
          data: { conversationId: directConvId, sourceQuestId: aliceHabitId, inviteeIds: [bob.id] }
        })
      ).status()
    ).toBe(201)

    // 3. Duo Challenge (0 Xu) -> Bob
    expect(
      (
        await request.post(`${API}/collaboration/challenges`, {
          headers: { Authorization: `Bearer ${alice.accessToken}` },
          data: {
            conversationId: directConvId,
            mode: 'DUO',
            name: 'Thách đấu Duo đọc sách 7 ngày',
            sourceQuestId: aliceHabitId,
            targetCount: 3,
            startAt: new Date().toISOString(),
            endAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
            inviteeIds: [bob.id]
          }
        })
      ).status()
    ).toBe(201)

    // 4. Group Challenge (0 Xu) -> Bob & Charlie
    expect(
      (
        await request.post(`${API}/collaboration/challenges`, {
          headers: { Authorization: `Bearer ${alice.accessToken}` },
          data: {
            conversationId: groupConvId,
            mode: 'GROUP',
            name: 'Thách đấu Nhóm dậy sớm 6h',
            sourceQuestId: aliceHabitId,
            targetCount: 5,
            startAt: new Date().toISOString(),
            endAt: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000).toISOString(),
            inviteeIds: [bob.id, charlie.id]
          }
        })
      ).status()
    ).toBe(201)

    // 5. 1:1 Quest Collaboration -> Bob
    expect(
      (
        await request.post(`${API}/collaboration/group-quests`, {
          headers: { Authorization: `Bearer ${alice.accessToken}` },
          data: { conversationId: directConvId, goalId: directGoalId, inviteeIds: [bob.id] }
        })
      ).status()
    ).toBe(201)

    // 6. Cooperative Group Quest -> Bob & Charlie
    expect(
      (
        await request.post(`${API}/collaboration/group-quests`, {
          headers: { Authorization: `Bearer ${alice.accessToken}` },
          data: { conversationId: groupConvId, goalId: groupGoalId, inviteeIds: [bob.id, charlie.id] }
        })
      ).status()
    ).toBe(201)

    // Unauthorized access check: Charlie (not invited to directGoalId) MUST be rejected with 403!
    const unauthSharedGoal = await request.get(`${API}/collaboration/shared-goal/${directGoalId}`, {
      headers: { Authorization: `Bearer ${charlie.accessToken}` }
    })
    expect(unauthSharedGoal.status()).toBe(403)

    // Pending invitee check: Bob BEFORE accepting directGoalId MUST also be rejected with 403!
    const pendingSharedGoal = await request.get(`${API}/collaboration/shared-goal/${directGoalId}`, {
      headers: { Authorization: `Bearer ${bob.accessToken}` }
    })
    expect(pendingSharedGoal.status()).toBe(403)

    const ctxB = await browser.newContext({ viewport: { width: 1366, height: 860 } })
    const pageB = await ctxB.newPage()

    try {
      await loginInBrowser(pageB, bob.email, bob.password)

      // =========================================================================
      // 1. TASK PAGE: ONLY Task collaboration; NO Challenges, NO Group Quests!
      // =========================================================================
      await pageB.goto('/work')
      await expect(pageB.getByTestId('work-task-pending-collabs')).toBeVisible({ timeout: 15_000 })
      // Explicit assertion: Challenges and Goal-based Group Quests MUST NOT appear on Task page!
      await expect(pageB.getByTestId('work-task-page').getByText('Thách đấu Duo đọc sách 7 ngày')).toHaveCount(0)
      await expect(pageB.getByTestId('work-task-page').getByText('Thách đấu Nhóm dậy sớm 6h')).toHaveCount(0)
      await expect(pageB.getByTestId('work-task-page').getByText('Chiến dịch chạy bộ 100km nhóm')).toHaveCount(0)

      await pageB.getByTestId('work-collab-accept').click()
      await expect(pageB.getByTestId('task-collab-badge').first()).toBeVisible({ timeout: 15_000 })
      await pageB.screenshot({ path: path.join(SHOT_DIR, '01-task-page-task-collaboration.png') })

      // =========================================================================
      // 2. HABIT PAGE: Personal Habits + Habit Collab + Duo Challenge + Group Challenge
      // =========================================================================
      await pageB.goto('/work/habits')
      await expect(pageB.getByTestId('habit-domain-filters')).toBeVisible({ timeout: 15_000 })
      await expect(pageB.getByTestId('habit-challenges-section')).toBeVisible({ timeout: 15_000 })

      // Accept Habit Collaboration + Duo Challenge + Group Challenge natively on Habit page!
      await pageB.getByTestId('habit-collab-accept').click()
      await expect(pageB.getByTestId('habit-collab-execute-btn')).toBeVisible({ timeout: 15_000 })

      const duoCard = pageB.getByTestId('habit-challenge-card').filter({ hasText: 'Thách đấu Duo đọc sách 7 ngày' })
      await duoCard.getByTestId('habit-challenge-accept').click()
      await expect(duoCard.getByTestId('habit-challenge-execute-btn')).toBeVisible({ timeout: 15_000 })
      await pageB.screenshot({ path: path.join(SHOT_DIR, '02-habit-page-personal-and-duo-challenge.png') })

      const groupCard = pageB.getByTestId('habit-challenge-card').filter({ hasText: 'Thách đấu Nhóm dậy sớm 6h' })
      await groupCard.getByTestId('habit-challenge-accept').click()
      await expect(groupCard.getByTestId('habit-challenge-execute-btn')).toBeVisible({ timeout: 15_000 })

      // Filter to "Thách đấu" to capture Group Challenge cleanly
      await pageB.getByTestId('habit-filter-challenges').click()
      await expect(groupCard).toBeVisible()
      await pageB.screenshot({ path: path.join(SHOT_DIR, '03-habit-page-group-challenge.png') })

      // Execute Bob's Duo Challenge participantQuestId and verify automatic progress sync -> 1/3!
      await duoCard.getByTestId('habit-challenge-execute-btn').click()
      await pageB.waitForURL(/\/work\/tasks\//, { timeout: 15_000 })
      const bobDuoQuestId = pageB.url().split('/work/tasks/')[1].split('?')[0]
      await completeQuestWithProof(request, bob.accessToken, bobDuoQuestId, 'bob-duo-ch')

      // Reload Habit page, open Challenge Detail Modal, verify progress 1/3 & screenshot!
      await pageB.goto('/work/habits?filter=challenges')
      const duoCardAfter = pageB.getByTestId('habit-challenge-card').filter({ hasText: 'Thách đấu Duo đọc sách 7 ngày' })
      await expect(duoCardAfter).toContainText('Tiến độ của bạn: 1/3 lượt', { timeout: 15_000 })
      await duoCardAfter.getByTestId('habit-challenge-detail-btn').click()
      await expect(pageB.getByTestId('habit-challenge-detail-modal')).toBeVisible({ timeout: 10_000 })
      await expect(pageB.getByTestId('habit-challenge-detail-modal')).toContainText('1/3 lượt')
      await pageB.screenshot({ path: path.join(SHOT_DIR, '04-challenge-detail-and-progress.png') })

      // =========================================================================
      // 3. QUEST PAGE: Personal Quests + Accepted 1:1 Quest Collab + Cooperative Group Quest
      // =========================================================================
      await pageB.goto('/work/quests')
      await expect(pageB.getByTestId('quest-shared-section')).toBeVisible({ timeout: 15_000 })

      // Accept 1:1 Quest Collaboration & Cooperative Group Quest natively on Quest page!
      const directQuestCard = pageB.getByTestId('quest-journey-card').filter({ hasText: 'Đồng hành luyện thi IELTS 7.5' })
      await directQuestCard.getByTestId('quest-invite-accept').click()
      await expect(directQuestCard).toContainText('Đồng hành Quest', { timeout: 15_000 })

      const groupQuestCard = pageB.getByTestId('quest-journey-card').filter({ hasText: 'Chiến dịch chạy bộ 100km nhóm' })
      await groupQuestCard.getByTestId('quest-invite-accept').click()
      await expect(groupQuestCard).toContainText('Quest nhóm hợp tác', { timeout: 15_000 })

      await pageB.screenshot({ path: path.join(SHOT_DIR, '05-quest-page-personal-and-shared-quests.png') })

      // Click accepted 1:1 Quest Collaboration card -> open native Participant Quest Detail!
      await directQuestCard.click()
      await pageB.waitForURL(new RegExp(`/work/quests/${directGoalId}`), { timeout: 15_000 })
      await expect(pageB.getByTestId('quest-participant-readonly-badge')).toBeVisible({ timeout: 15_000 })
      await expect(pageB.getByTestId('shared-quest-milestones')).toContainText('Chặng 1: Listening & Reading cơ bản')
      await expect(pageB.getByTestId('quest-add-task-btn')).toHaveCount(0)
      await expect(pageB.getByTestId('shared-quest-execute-btn')).toBeVisible()
      await pageB.screenshot({ path: path.join(SHOT_DIR, '06-quest-detail-accepted-participant.png') })

      // Click Group Quest card -> open native Group Quest Detail!
      await pageB.goto(`/work/quests/${groupGoalId}`)
      await expect(pageB.getByTestId('quest-participant-readonly-badge')).toBeVisible({ timeout: 15_000 })
      await expect(pageB.getByTestId('shared-quest-milestones')).toContainText('Chặng khởi động 30km đầu tiên')
      await expect(pageB.getByTestId('shared-quest-participants-list')).toContainText(bob.username)
      await pageB.screenshot({ path: path.join(SHOT_DIR, '07-group-quest-detail.png') })

      // Re-check Task page after accepting all 6 items: NO challenges or Group Quests leaked into Task page!
      await pageB.goto('/work')
      await expect(pageB.getByTestId('work-task-page')).toBeVisible({ timeout: 15_000 })
      await expect(pageB.getByTestId('work-task-page').getByText('Thách đấu Duo đọc sách 7 ngày')).toHaveCount(0)
      await expect(pageB.getByTestId('work-task-page').getByText('Thách đấu Nhóm dậy sớm 6h')).toHaveCount(0)
      await expect(pageB.getByTestId('work-task-page').getByText('Chiến dịch chạy bộ 100km nhóm')).toHaveCount(0)

      // =========================================================================
      // 4. CALENDAR: Scheduled accepted Habit collaboration appears cleanly!
      // =========================================================================
      await pageB.goto('/calendar')
      await expect(pageB.getByText('Đọc sách 20 phút buổi tối').first()).toBeVisible({ timeout: 15_000 })
      await pageB.screenshot({ path: path.join(SHOT_DIR, '08-calendar-scheduled-participant-activities.png') })
    } finally {
      await ctxB.close()
    }
  })
})
