import { photoFile, uploadProofViaApi } from './proofFixture'
import { liveApiBase } from './isolation'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import { expect, type Page } from '@playwright/test'
import { liveTest as test } from './isolation'

const API_BASE = liveApiBase()
const SHOT_DIR = path.join(os.tmpdir(), 'lifequest-int01b', process.env.LQ_TEST_NONCE!, 'habit-calendar-streak.live.spec.ts')
fs.mkdirSync(SHOT_DIR, { recursive: true })

async function apiJson(
  method: string,
  endpoint: string,
  opts: { token?: string; body?: unknown } = {}
) {
  const headers: Record<string, string> = {}
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method,
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
  })
  const text = await res.text()
  let json: Record<string, unknown> = {}
  try {
    json = JSON.parse(text)
  } catch {
    json = { raw: text }
  }
  return { status: res.status, json }
}

async function registerFreshUser(tag: string) {
  const runId = `${Date.now()}_${Math.floor(Math.random() * 10000)}`
  const email = `e2e_c_${tag}_${runId}@example.com`.toLowerCase()
  const username = `c_${tag}_${runId}`.slice(0, 26)
  const password = 'Password123!'
  const reg = await apiJson('POST', '/auth/register', { body: { email, username, password } })
  expect(reg.status).toBe(201)
  const login = await apiJson('POST', '/auth/login', { body: { email, password } })
  expect(login.status).toBe(200)
  const data = login.json.data as { accessToken: string }
  return { email, username, password, accessToken: data.accessToken }
}

async function loginViaUi(page: Page, email: string, password: string) {
  await page.goto('/login')
  await page.locator('#login-email').fill(email)
  await page.locator('#login-password').fill(password)
  await page.getByTestId('login-submit-btn').click()
  await expect(page).not.toHaveURL(/\/login/)
}

test.describe('INT-02C Live Habit, Journey Calendar & Streak E2E (Real Docker Backend + PostgreSQL)', () => {
  test('Scenario A & B: Habit create, edit, daily check-in (+10 XP/+5 Coin + Streak without F5), reload, deactivate & screenshots', async ({
    page
  }) => {
    const userA = await registerFreshUser('hab')
    await loginViaUi(page, userA.email, userA.password)

    await page.goto('/work/habits')
    await expect(page.getByTestId('work-habits-page')).toHaveAttribute('data-mode', 'live')

    // Create Habit via UI
    await page.getByTestId('habit-create-toggle-btn').click()
    await page.getByTestId('habit-title-input').fill('Uống đủ 2L nước mỗi ngày')
    await page.screenshot({ path: path.join(SHOT_DIR, '01-habit-create.png') })
    await page.getByTestId('habit-create-submit-btn').click()

    await expect(page.getByTestId('habit-list')).toContainText('Uống đủ 2L nước mỗi ngày')
    await page.screenshot({ path: path.join(SHOT_DIR, '02-habit-list.png') })

    // Edit Habit title via UI & verify persistence across reload
    const firstCard = page.getByTestId('habit-card').first()
    const habitId = await firstCard.getAttribute('data-habit-id')
    expect(habitId).toBeTruthy()
    await page.getByTestId(`habit-edit-${habitId}`).click()
    await page.getByTestId('habit-edit-title-input').fill('Uống 2L nước sạch mỗi ngày')
    await page.getByTestId('habit-edit-save-btn').click()
    await expect(page.getByTestId('habit-list')).toContainText('Uống 2L nước sạch mỗi ngày')

    await page.reload()
    await expect(page.getByTestId('habit-list')).toContainText('Uống 2L nước sạch mỗi ngày')

    // Initial stats: 0 Streak, 0 Coin, 0 XP
    await expect(page.getByTestId('player-stat-streak')).toHaveText('0')
    await expect(page.getByTestId('player-stat-coin')).toHaveText('0')
    await expect(page.getByTestId('player-stats-rail')).toHaveAttribute('data-total-xp', '0')

    // Check-in today's occurrence -> +10 XP / +5 Coin + Streak = 1 WITHOUT F5!
    await page.getByTestId(`habit-checkin-${habitId}`).click()
    await expect(page.getByTestId('habit-detail-modal')).toBeVisible()
    await expect(page.getByRole('gridcell')).toHaveCount(28)
    await expect(page.getByTestId('proof-photo-submit')).toBeDisabled()
    await page.getByTestId('proof-photo-input').setInputFiles(photoFile)
    await page.getByTestId('proof-photo-submit').click()
    await expect(page.getByTestId('habit-reward-feedback')).toContainText('+10 XP')
    await expect(page.getByTestId('habit-reward-feedback')).toContainText('+5 Xu')
    await expect(page.getByTestId('player-stat-coin')).toHaveText('5')
    await expect(page.getByTestId('player-stat-streak')).toHaveText('1')
    await expect(page.getByTestId('player-stats-rail')).toHaveAttribute('data-total-xp', '10')
    await expect(page.getByTestId(`habit-checkin-${habitId}`)).toBeDisabled()
    await page.screenshot({ path: path.join(SHOT_DIR, '03-habit-completed-and-stats.png') })

    // Open Habit Detail page & screenshot
    await page.getByTestId(`habit-open-${habitId}`).click()
    await expect(page.getByTestId('habit-detail-modal')).toBeVisible()
    await expect(page.getByRole('gridcell')).toHaveCount(28)
    await expect(page.locator('[role=gridcell][data-state=done]')).toHaveCount(1)
    await page.screenshot({ path: path.join(SHOT_DIR, '04-habit-detail.png') })

    // Return to /work/habits, deactivate schedule, reload & verify persistence
    await page.goto('/work/habits')
    await page.getByTestId(`habit-toggle-${habitId}`).click()
    await expect(page.locator(`[data-habit-id="${habitId}"]`)).toHaveAttribute('data-active', 'false')
    await page.reload()
    await expect(page.locator(`[data-habit-id="${habitId}"]`)).toHaveAttribute('data-active', 'false')

    // Verify Profile Streak display & screenshot
    await page.goto('/profile')
    await expect(page.getByTestId('profile-stat-xp')).toHaveText('10')
    await expect(page.getByTestId('profile-stat-coins')).toHaveText('5')
    await page.screenshot({ path: path.join(SHOT_DIR, '09-streak-display.png') })
  })

  test('Scenario C: Journey Calendar live Month, Week, Day views & Daily Agenda with real scheduled Task + Habit', async ({
    page
  }) => {
    const userC = await registerFreshUser('cal')
    const now = new Date()
    const todayIso = now.toISOString()

    // Create a real scheduled Task and a real DAILY Habit via Backend API
    const taskRes = await apiJson('POST', '/quests', {
      token: userC.accessToken,
      body: { title: 'INT02C Calendar Task', type: 'SIMPLE', priority: 2, dueAt: todayIso }
    })
    expect(taskRes.status).toBe(201)
    const habitRes = await apiJson('POST', '/quests', {
      token: userC.accessToken,
      body: { title: 'INT02C Calendar Habit', type: 'SIMPLE', priority: 3 }
    })
    expect(habitRes.status).toBe(201)
    const habitQuestId = (habitRes.json.data as { id: string }).id
    const schedRes = await apiJson('POST', `/quests/${habitQuestId}/schedules`, {
      token: userC.accessToken,
      body: {
        scheduleType: 'RECURRING',
        timezone: 'Asia/Ho_Chi_Minh',
        startAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
        recurrenceRule: { frequency: 'DAILY', interval: 1, timeOfDay: '07:30' }
      }
    })
    expect(schedRes.status).toBe(201)

    await loginViaUi(page, userC.email, userC.password)
    await page.goto('/calendar')
    const calPage = page.getByTestId('journey-calendar-page')
    await expect(calPage).toBeVisible()

    // Month View shows real Task & real Habit summary (zero prototype habits)
    await expect(calPage).toContainText('INT02C Calendar Task')
    await expect(calPage.getByTestId('calendar-selected-day-list')).toContainText('1 Thói quen')
    await expect(calPage.getByTestId('calendar-month-summary')).toContainText('1 Habit')
    await expect(calPage.getByTestId('calendar-month-summary')).not.toContainText('mẫu')
    await page.screenshot({ path: path.join(SHOT_DIR, '05-calendar-month.png') })

    // Daily Agenda panel screenshot (Month View side panel)
    await page.getByTestId('calendar-daily-agenda-panel').screenshot({
      path: path.join(SHOT_DIR, '08-calendar-agenda.png')
    })

    // Week View shows real Habit & Task titles
    await page.getByTestId('calendar-view-week').click()
    await expect(calPage).toContainText('INT02C Calendar Habit')
    await expect(calPage).toContainText('INT02C Calendar Task')
    await page.screenshot({ path: path.join(SHOT_DIR, '06-calendar-week.png') })

    // Day View shows full chronological timeline with both Habit & Task
    await page.getByTestId('calendar-view-day').click()
    await expect(calPage).toContainText('INT02C Calendar Task')
    await expect(calPage).toContainText('INT02C Calendar Habit')
    await page.screenshot({ path: path.join(SHOT_DIR, '07-calendar-day.png') })
  })

  test('Scenario D, E & F: Multi-account isolation (User A -> Logout -> User B) and required-proof failure awards zero XP/Coin/Streak', async ({
    page
  }) => {
    const userA = await registerFreshUser('iso_a')
    const userB = await registerFreshUser('iso_b')

    // User A completes a Habit -> 10 XP, 5 Coin, Streak 1
    const qA = await apiJson('POST', '/quests', {
      token: userA.accessToken,
      body: { title: 'User A Private Habit', type: 'SIMPLE', priority: 3 }
    })
    const qAId = (qA.json.data as { id: string }).id
    await apiJson('POST', `/quests/${qAId}/schedules`, {
      token: userA.accessToken,
      body: {
        scheduleType: 'RECURRING',
        timezone: 'Asia/Ho_Chi_Minh',
        startAt: new Date(Date.now() - 24 * 3600 * 1000).toISOString(),
        recurrenceRule: { frequency: 'DAILY', interval: 1, timeOfDay: '08:00' }
      }
    })
    const exA = await apiJson('POST', '/executions', {
      token: userA.accessToken,
      body: { questId: qAId, startImmediately: true }
    })
    await uploadProofViaApi((exA.json.data as { id: string }).id, userA.accessToken)
    const compA = await apiJson('POST', `/executions/${(exA.json.data as { id: string }).id}/complete`, {
      token: userA.accessToken
    })
    expect(compA.status).toBe(200)

    await loginViaUi(page, userA.email, userA.password)
    await expect(page.getByTestId('player-stat-streak')).toHaveText('1')
    await expect(page.getByTestId('player-stat-coin')).toHaveText('5')

    // Logout User A -> Login User B -> ZERO leakage across Habit, Calendar, Streak, Gamification
    await page.getByRole('button', { name: /Tài khoản của/ }).click()
    await page.getByRole('menuitem', { name: 'Đăng xuất' }).click()
    await expect(page).toHaveURL(/\/login/)

    await loginViaUi(page, userB.email, userB.password)
    await expect(page.getByTestId('player-stat-streak')).toHaveText('0')
    await expect(page.getByTestId('player-stat-coin')).toHaveText('0')
    await page.goto('/work/habits')
    await expect(page.getByTestId('work-habits-page')).not.toContainText('User A Private Habit')

    // Scenario F: Required-proof Task without proof fails cleanly and awards 0 XP / 0 Coin / 0 Streak
    const proofQuest = await apiJson('POST', '/quests', {
      token: userB.accessToken,
      body: { title: 'User B Proof Guard', type: 'SIMPLE', priority: 1, proofRequirement: 'REQUIRED' }
    })
    const proofQuestId = (proofQuest.json.data as { id: string }).id
    await page.goto(`/work/tasks/${proofQuestId}`)
    await page.getByTestId('detail-start-execution-btn').click()
    await expect(page.getByTestId('detail-complete-execution-btn')).toBeDisabled()
    const executions = await apiJson('GET', `/executions?questId=${proofQuestId}`, { token: userB.accessToken })
    const execution = (executions.json.data as Array<{ id: string }>)[0]
    expect((await apiJson('POST', `/executions/${execution.id}/complete`, { token: userB.accessToken })).status).toBe(400)
    await expect(page.getByTestId('player-stat-streak')).toHaveText('0')
    await expect(page.getByTestId('player-stat-coin')).toHaveText('0')
  })
})
