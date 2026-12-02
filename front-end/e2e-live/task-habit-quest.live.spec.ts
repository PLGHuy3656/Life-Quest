import { attachTaskPhotoViaUi, photoFile } from './proofFixture'
import { liveApiBase } from './isolation'
import { expect, type Page } from '@playwright/test'
import { liveTest as test } from './isolation'

// INT-01C — Task, Habit & Quest live regression on UI Baseline v1.0 (real Backend + PostgreSQL, no route mocking)
const API_BASE = liveApiBase()
const DAY = 24 * 60 * 60 * 1000

async function apiJson(method: string, endpoint: string, opts: { token?: string; body?: unknown } = {}) {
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
  return { status: res.status, json, data: json.data as never }
}

async function freshUser(tag: string) {
  const runId = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`
  const email = `int01c_${tag}_${runId}@example.com`
  const username = `c1c_${tag}_${runId}`.slice(0, 26)
  const password = 'Password123!'
  expect((await apiJson('POST', '/auth/register', { body: { email, username, password } })).status).toBe(201)
  const login = await apiJson('POST', '/auth/login', { body: { email, password } })
  expect(login.status).toBe(200)
  return { email, password, token: (login.data as { accessToken: string }).accessToken }
}

async function loginViaUi(page: Page, email: string, password: string) {
  await page.goto('/login')
  await page.locator('#login-email').fill(email)
  await page.locator('#login-password').fill(password)
  await page.getByTestId('login-submit-btn').click()
  await expect(page).not.toHaveURL(/\/login/)
}

async function logoutViaUi(page: Page) {
  await page.getByRole('button', { name: /Tài khoản của/ }).click()
  await page.getByRole('menuitem', { name: 'Đăng xuất' }).click()
  await expect(page).toHaveURL(/\/login/)
}

test.describe('INT-01C Task / Habit / Quest live regression', () => {
  test('Failed Habit upload retains one retryable execution and gives no rewards', async ({ page }) => {
    const a = await freshUser('hb')
    const quest = await apiJson('POST', '/quests', {
      token: a.token,
      body: { title: 'INT01C proof habit', priority: 3, proofRequirement: 'REQUIRED' }
    })
    expect(quest.status).toBe(201)
    const questId = (quest.data as { id: string }).id
    const sch = await apiJson('POST', `/quests/${questId}/schedules`, {
      token: a.token,
      body: {
        scheduleType: 'RECURRING',
        timezone: 'Asia/Ho_Chi_Minh',
        startAt: new Date(Date.now() - DAY).toISOString(),
        recurrenceRule: { frequency: 'DAILY', interval: 1 }
      }
    })
    expect(sch.status).toBe(201)
    const scheduleId = (sch.data as { id: string }).id

    await loginViaUi(page, a.email, a.password)
    await page.goto('/work/habits')
    await expect(page.getByTestId('work-habits-page')).toHaveAttribute('data-mode', 'live')

    await page.getByTestId(`habit-checkin-${scheduleId}`).click()
    for (let attempt = 1; attempt <= 2; attempt++) {
      await page.getByTestId('proof-photo-input').setInputFiles({ ...photoFile, buffer: Buffer.from('invalid photo') })
      const upload = page.waitForResponse((response) => response.url().includes('/media/executions/')
        && response.url().endsWith('/proof') && response.request().method() === 'PUT')
      await page.getByTestId('proof-photo-submit').click()
      const rejection = await upload
      expect(rejection.status()).toBe(422)
      expect(await rejection.json()).toMatchObject({ error: { code: 'MEDIA_INVALID_IMAGE' } })
      const alert = page.getByTestId('proof-photo-form').getByRole('alert')
      await expect(alert).toContainText('không chứa ảnh hợp lệ')
      await expect(alert).not.toContainText(/already in progress/i)
    }
    const ex = await apiJson('GET', `/executions?questId=${questId}`, { token: a.token })
    const list = ex.data as Array<{ status: string }>
    expect(list).toHaveLength(1)
    expect(list[0].status).toBe('IN_PROGRESS')
    const g = await apiJson('GET', '/gamification/me', { token: a.token })
    expect(Number((g.data as { totalXp: number }).totalXp)).toBe(0)
  })

  test('Two accounts: Task/Quest deep links of another user show an error state, data stays scoped after logout/login', async ({ page }) => {
    const a = await freshUser('xa')
    const b = await freshUser('xb')
    const goal = await apiJson('POST', '/goals', {
      token: a.token,
      body: {
        title: 'INT01C Quest of A',
        startDate: new Date().toISOString(),
        dueDate: new Date(Date.now() + 14 * DAY).toISOString()
      }
    })
    expect(goal.status).toBe(201)
    const goalId = (goal.data as { id: string }).id
    const ms = await apiJson('POST', `/goals/${goalId}/milestones`, { token: a.token, body: { title: 'Chặng một của A' } })
    expect([200, 201]).toContain(ms.status)
    const milestoneId = (ms.data as { id: string }).id
    const task = await apiJson('POST', '/quests', {
      token: a.token,
      body: { title: 'INT01C linked task of A', goalId, milestoneId, dueAt: new Date(Date.now() + 2 * DAY).toISOString() }
    })
    expect(task.status).toBe(201)
    const taskId = (task.data as { id: string }).id

    // A sees own data in the frozen UI
    await loginViaUi(page, a.email, a.password)
    await page.goto(`/work/tasks/${taskId}`)
    await expect(page.getByTestId('task-detail-page')).toHaveAttribute('data-quest-id', taskId)
    await expect(page.getByTestId('task-detail-page')).toContainText('INT01C linked task of A')
    await page.getByTestId('detail-start-execution-btn').click()
    await attachTaskPhotoViaUi(page)
    await page.getByTestId('detail-complete-execution-btn').click()
    await expect(page.getByTestId('detail-execution-completed')).toBeVisible()
    await page.reload()
    await expect(page.getByTestId('detail-execution-completed')).toBeVisible()
    await page.goto(`/work/quests/${goalId}`)
    await expect(page.locator('body')).toContainText('INT01C Quest of A')
    await expect(page.locator('body')).toContainText('Chặng một của A')
    await expect(page.getByTestId('epic-task-group')).toContainText('1/1 nhiệm vụ')
    await page.reload()
    await expect(page.getByTestId('epic-task-group')).toContainText('1/1 nhiệm vụ')
    await expect(page.locator('body')).toContainText('Chặng một của A')
    await logoutViaUi(page)

    // B cannot open A's task/quest and never sees A's titles anywhere
    await loginViaUi(page, b.email, b.password)
    await page.goto(`/work/tasks/${taskId}`)
    await expect(page.getByTestId('task-detail-page').getByRole('alert')).toBeVisible()
    await expect(page.locator('body')).not.toContainText('INT01C linked task of A')
    await page.goto(`/work/quests/${goalId}`)
    await expect(page.getByRole('heading', { name: /Không có quyền truy cập hành trình/ })).toBeVisible()
    await expect(page.locator('body')).not.toContainText('INT01C Quest of A')
    await page.goto('/work/tasks')
    await expect(page.locator('body')).not.toContainText('INT01C linked task of A')
    await page.goto('/work/quests')
    await expect(page.locator('body')).not.toContainText('INT01C Quest of A')
    await logoutViaUi(page)

    // A again: no leakage from B's session, A's data intact
    await loginViaUi(page, a.email, a.password)
    await page.goto('/work/quests')
    await expect(page.locator('body')).toContainText('INT01C Quest of A')
  })
})
