import { attachTaskPhotoViaUi, uploadProofViaApi } from './proofFixture'
import { liveApiBase } from './isolation'
import os from 'node:os'
import fs from 'node:fs'
import path from 'node:path'
import { expect, type Page } from '@playwright/test'
import { liveTest as test } from './isolation'

const API_BASE = liveApiBase()
const SCREENSHOT_DIR = path.join(os.tmpdir(), 'lifequest-int01b', process.env.LQ_TEST_NONCE!, 'xp-coin-sync.live.spec.ts')

fs.mkdirSync(SCREENSHOT_DIR, { recursive: true })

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
  const email = `e2e_xp2_${tag}_${runId}@example.com`.toLowerCase()
  const username = `xp2_${tag}_${runId}`.slice(0, 26)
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

test.describe('INT-02B.2 Server-Authoritative Reward Policy V1 Live E2E (ZERO SQL Reward Hacking)', () => {
  test('Scenario A + B: Create normal MEDIUM Task via UI -> +20 XP / +10 Coin without F5, reload, re-login, duplicate guard & HIGH/Level-Up', async ({
    page
  }) => {
    const userA = await registerFreshUser('a')
    await loginViaUi(page, userA.email, userA.password)

    // Verify initial Player Stats (0 XP, 0 Coin, Level 1)
    const statsRail = page.getByTestId('player-stats-rail')
    await expect(statsRail).toHaveAttribute('data-source', 'LIVE')
    await expect(page.getByTestId('player-stat-coin')).toHaveText('0')
    await expect(page.getByTestId('player-stats-rail')).toHaveAttribute('data-level', '1')
    await expect(page.getByTestId('desktop-header-level-badge')).toContainText('Lv.1')
    await expect(statsRail).toHaveAttribute('data-total-xp', '0')

    await page.goto('/')
    await expect(statsRail).toHaveAttribute('data-source', 'LIVE', { timeout: 15_000 })
    const rejectedTitle = 'Task rejected by QA network fault'
    const createRequest = '**/api/v1/quests'
    await page.route(createRequest, async (route) => {
      if (route.request().method() === 'POST') {
        await route.fulfill({ status: 503, json: { error: { message: 'QA creation unavailable' } } })
      } else {
        await route.continue()
      }
    })
    await page.getByPlaceholder(/Tôi muốn/i).fill(rejectedTitle)
    await page.getByRole('button', { name: 'Gửi mục mới' }).click()
    await expect(page.getByText('QA creation unavailable')).toBeVisible()
    await expect(page.getByPlaceholder(/Tôi muốn/i)).toHaveValue(rejectedTitle)
    await expect(page).toHaveURL(/\/$/)
    await page.unroute(createRequest)

    // Create a normal MEDIUM priority Task (priority=2) through the ACTUAL UI (Fox Quick Create)!
    const taskTitle = `Normal Medium Task ${Date.now()}`
    const quickInput = page.getByPlaceholder(/Tôi muốn/i)
    await expect(quickInput).toBeVisible()
    await quickInput.fill(taskTitle)
    await page.getByRole('button', { name: 'Gửi mục mới' }).click()

    await expect(page).toHaveURL(/\/work\/tasks$/)
    await expect(page.getByTestId('task-detail-page')).toHaveCount(0)
    // Open the created Task Detail page from Work Hub
    const taskCardText = page.getByTestId('work-task-page').getByText(taskTitle).first()
    await expect(taskCardText).toBeVisible({ timeout: 10_000 })
    await taskCardText.click()
    await expect(page.getByTestId('task-detail-page')).toBeVisible()

    // Server MUST have automatically assigned +20 XP / +10 Coin for MEDIUM priority (NO SQL update!)
    await expect(page.getByTestId('task-detail-page')).toContainText('+20 XP')
    await expect(page.getByTestId('task-detail-page')).toContainText('+10')

    // Capture BEFORE screenshot
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '01-before-completion.png'),
      fullPage: false
    })

    // Start -> Complete Task (NO F5!)
    await page.getByTestId('detail-start-execution-btn').click()
    await expect(page.getByTestId('detail-complete-execution-btn')).toBeVisible()
    await attachTaskPhotoViaUi(page)
    await page.getByTestId('detail-complete-execution-btn').click()

    // Immediate visible reward feedback & PlayerStatsRail sync WITHOUT F5
    await expect(page.getByTestId('detail-execution-completed')).toBeVisible()
    await expect(page.getByTestId('detail-reward-feedback')).toContainText('+20 XP')
    await expect(page.getByTestId('detail-reward-feedback')).toContainText('+10 Xu')
    await expect(page.getByTestId('player-stat-coin')).toHaveText('10')
    await expect(page.getByTestId('player-stats-rail')).toHaveAttribute('data-level', '1')
    await expect(page.getByTestId('desktop-header-level-badge')).toContainText('Lv.1')
    await expect(statsRail).toHaveAttribute('data-total-xp', '20')

    // Capture AFTER screenshot
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '02-after-completion.png'),
      fullPage: false
    })

    // Duplicate completion guard (button disabled + API 409)
    await expect(page.getByTestId('detail-execution-completed')).toBeDisabled()
    const questsRes = await apiJson('GET', '/quests', { token: userA.accessToken })
    const createdQuest = (questsRes.json.data as Array<{ id: string; title: string }>).find(
      (q) => q.title === taskTitle
    )
    expect(createdQuest).toBeTruthy()
    const execList = await apiJson('GET', `/executions?questId=${createdQuest!.id}`, {
      token: userA.accessToken
    })
    const completedId = (execList.json.data as Array<{ id: string }>)[0].id
    const dupComplete = await apiJson('POST', `/executions/${completedId}/complete`, {
      token: userA.accessToken
    })
    expect(dupComplete.status).toBe(409)

    // Profile displays authoritative 20 XP / 10 Coin / Level 1
    await page.goto('/profile')
    await expect(page.getByTestId('profile-stat-xp')).toHaveText('20')
    await expect(page.getByTestId('profile-stat-coins')).toHaveText('10')
    await expect(page.getByTestId('profile-stat-level')).toHaveText('1')

    // Reload -> values persist
    await page.reload()
    await expect(page.getByTestId('profile-stat-xp')).toHaveText('20')
    await expect(page.getByTestId('profile-stat-coins')).toHaveText('10')

    // Also verify HIGH priority (+30 XP / +15 Coin), Epic-linked Task (+20 XP / +10 Coin), and Level 2 crossing (20 + 30 + 30 + 20 = 100 XP -> Level 2!)
    const goalRes = await apiJson('POST', '/goals', {
      token: userA.accessToken,
      body: {
        title: 'INT02B2 Reward Goal',
        startDate: new Date().toISOString(),
        dueDate: new Date(Date.now() + 7 * 86400_000).toISOString()
      }
    })
    const msRes = await apiJson('POST', `/goals/${(goalRes.json.data as { id: string }).id}/milestones`, {
      token: userA.accessToken,
      body: { title: 'Epic 1' }
    })

    for (const spec of [
      { title: 'High Task 1', priority: 1 },
      { title: 'High Task 2', priority: 1 },
      {
        title: 'Epic Linked Medium Task',
        priority: 2,
        goalId: (goalRes.json.data as { id: string }).id,
        milestoneId: (msRes.json.data as { id: string }).id
      }
    ]) {
      const qr = await apiJson('POST', '/quests', { token: userA.accessToken, body: spec })
      expect(qr.status).toBe(201)
      const exr = await apiJson('POST', '/executions', {
        token: userA.accessToken,
        body: { questId: (qr.json.data as { id: string }).id, startImmediately: true }
      })
      expect(exr.status).toBe(201)
      await uploadProofViaApi((exr.json.data as { id: string }).id, userA.accessToken)
      const cr = await apiJson('POST', `/executions/${(exr.json.data as { id: string }).id}/complete`, {
        token: userA.accessToken
      })
      expect(cr.status).toBe(200)
    }

    // Logout & re-login -> verify persisted 100 XP / 50 Coin / Level 2
    await page.getByRole('button', { name: /Tài khoản của/ }).click()
    await page.getByRole('menuitem', { name: 'Đăng xuất' }).click()
    await expect(page).toHaveURL(/\/login/)

    await loginViaUi(page, userA.email, userA.password)
    await expect(page.getByTestId('player-stat-coin')).toHaveText('50')
    await expect(page.getByTestId('player-stats-rail')).toHaveAttribute('data-level', '2')
    await expect(page.getByTestId('desktop-header-level-badge')).toContainText('Lv.2')
    await expect(page.getByTestId('player-stats-rail')).toHaveAttribute('data-total-xp', '100')

    await page.goto('/profile')
    await expect(page.getByTestId('profile-stat-level')).toHaveText('2')
    await page.screenshot({
      path: path.join(SCREENSHOT_DIR, '03-profile-level2-after-completion.png'),
      fullPage: false
    })
  })

  test('Scenario C + D: Cross-account isolation and required-proof failure awards 0 XP / 0 Coin', async ({
    page
  }) => {
    const userA = await registerFreshUser('iso_a')
    const userB = await registerFreshUser('iso_b')

    // User A completes a normal HIGH Task (+30 XP / +15 Coin, zero SQL hacking)
    const qA = await apiJson('POST', '/quests', {
      token: userA.accessToken,
      body: { title: 'User A High Task', type: 'SIMPLE', priority: 1 }
    })
    expect(qA.status).toBe(201)
    const exA = await apiJson('POST', '/executions', {
      token: userA.accessToken,
      body: { questId: (qA.json.data as { id: string }).id, startImmediately: true }
    })
    await uploadProofViaApi((exA.json.data as { id: string }).id, userA.accessToken)
    expect((await apiJson('POST', `/executions/${(exA.json.data as { id: string }).id}/complete`, { token: userA.accessToken })).status).toBe(200)

    await loginViaUi(page, userA.email, userA.password)
    await expect(page.getByTestId('player-stat-coin')).toHaveText('15')
    await expect(page.getByTestId('player-stats-rail')).toHaveAttribute('data-total-xp', '30')

    // Logout User A -> Login User B -> ZERO leakage
    await page.getByRole('button', { name: /Tài khoản của/ }).click()
    await page.getByRole('menuitem', { name: 'Đăng xuất' }).click()
    await expect(page).toHaveURL(/\/login/)

    await loginViaUi(page, userB.email, userB.password)
    await expect(page.getByTestId('player-stat-coin')).toHaveText('0')
    await expect(page.getByTestId('player-stats-rail')).toHaveAttribute('data-total-xp', '0')

    // Proof-required HIGH task without proof must fail cleanly & award 0
    const proofQuest = await apiJson('POST', '/quests', {
      token: userB.accessToken,
      body: {
        title: 'User B Proof Required Task',
        type: 'SIMPLE',
        priority: 1,
        proofRequirement: 'REQUIRED'
      }
    })
    expect(proofQuest.status).toBe(201)
    expect((proofQuest.json.data as { xpReward: number }).xpReward).toBe(30)

    await page.goto(`/work/tasks/${(proofQuest.json.data as { id: string }).id}`)
    await page.getByTestId('detail-start-execution-btn').click()
    await expect(page.getByTestId('detail-complete-execution-btn')).toBeVisible()
    await expect(page.getByTestId('detail-complete-execution-btn')).toBeDisabled()
    const executions = await apiJson('GET', `/executions?questId=${(proofQuest.json.data as { id: string }).id}`, { token: userB.accessToken })
    const executionId = (executions.json.data as Array<{ id: string }>)[0].id
    expect((await apiJson('POST', `/executions/${executionId}/complete`, { token: userB.accessToken })).status).toBe(400)
    await expect(page.getByTestId('detail-reward-feedback')).toHaveCount(0)
    await expect(page.getByTestId('player-stat-coin')).toHaveText('0')
    await expect(page.getByTestId('player-stats-rail')).toHaveAttribute('data-total-xp', '0')
  })
})
