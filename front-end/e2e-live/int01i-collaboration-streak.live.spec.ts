import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { liveApiBase } from './isolation'
import { makeUniquePngBuffer } from './proofFixture'

const API = liveApiBase()
const SHOT_DIR = path.resolve(process.cwd(), '..', 'docs', 'integration', 'screenshots', 'int01i')

async function registerAndLogin(request: APIRequestContext, tag: string) {
  const uniq = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
  const email = `int01i_${tag}_${uniq}@example.com`
  const username = `int01i_${tag}_${uniq}`
  const password = 'Int01iPassword123!'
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

async function createAndCompleteTask(
  request: APIRequestContext,
  token: string,
  title: string,
  withProof = true
) {
  const qRes = await request.post(`${API}/quests`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { title, type: 'SIMPLE', priority: 2 }
  })
  expect(qRes.status()).toBe(201)
  const questId = (await qRes.json()).data.id as string

  const exRes = await request.post(`${API}/executions`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { questId }
  })
  expect(exRes.status()).toBe(201)
  const executionId = (await exRes.json()).data.id as string

  const startRes = await request.post(`${API}/executions/${executionId}/start`, {
    headers: { Authorization: `Bearer ${token}` }
  })
  expect(startRes.status()).toBe(200)

  if (withProof) {
    const png = makeUniquePngBuffer(title)
    const upRes = await request.put(`${API}/media/executions/${executionId}/proof`, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'image/png' },
      data: png
    })
    expect(upRes.status()).toBe(200)
  }

  const compRes = await request.post(`${API}/executions/${executionId}/complete`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {}
  })
  expect(compRes.status()).toBe(200)
  return { questId, executionId }
}

test.describe('INT-01I Live Activity Sharing, Social Streak, Collaboration & Non-Wagering Duo Challenge', () => {
  test('end-to-end live flow across Messenger, Details Panel, Floating Chat, and TaskDetailPage', async ({
    browser,
    request
  }) => {
    test.setTimeout(120_000)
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

    // Create & complete real tasks with proofs for both Alice & Bob
    const aliceTask = await createAndCompleteTask(request, alice.accessToken, 'Hoàn thành 5km chạy sáng', true)
    await createAndCompleteTask(request, bob.accessToken, 'Đọc 30 trang sách', true)

    const ctxA = await browser.newContext({ viewport: { width: 1366, height: 860 } })
    const ctxB = await browser.newContext({ viewport: { width: 1366, height: 860 } })
    const pageA = await ctxA.newPage()
    const pageB = await ctxB.newPage()

    try {
      await loginInBrowser(pageA, alice.email, alice.password)
      await loginInBrowser(pageB, bob.email, bob.password)

      // 1. Alice opens Messenger, selects Bob, opens Activity Modal, shares completed execution with proof
      await pageA.goto('/messages')
      await expect(pageA.getByTestId('messenger-sidebar')).toBeVisible({ timeout: 15_000 })
      await pageA.getByTestId('messenger-sidebar').getByText(bob.username).first().click()
      await expect(pageA.getByTestId('messenger-open-activity-btn')).toBeVisible({ timeout: 15_000 })
      await pageA.getByTestId('messenger-open-activity-btn').click()
      await expect(pageA.getByTestId('messenger-activity-modal')).toBeVisible()
      await expect(pageA.getByTestId('activity-completed-select')).toBeVisible({ timeout: 10_000 })
      await pageA.screenshot({ path: path.join(SHOT_DIR, '01-messenger-activity-modal.png') })

      await pageA.getByTestId('activity-share-completed-submit').click()
      await expect(pageA.getByTestId('messenger-activity-modal')).toBeHidden({ timeout: 10_000 })
      await expect(pageA.getByTestId('messenger-activity-card').first()).toBeVisible({ timeout: 15_000 })
      await expect(pageA.getByTestId('messenger-activity-proof-image').first()).toBeVisible({ timeout: 15_000 })
      await expect(pageA.getByTestId('live-social-streak-badge').first()).toContainText('0/3')

      // Alice sends a Collaboration Invitation and a Non-Wagering Duo Challenge
      await pageA.getByTestId('messenger-open-activity-btn').click()
      await pageA.getByTestId('activity-tab-collab').click()
      await pageA.getByTestId('collab-create-submit').click()
      await expect(pageA.getByTestId('messenger-activity-modal')).toBeHidden({ timeout: 10_000 })

      await pageA.getByTestId('messenger-open-activity-btn').click()
      await pageA.getByTestId('activity-tab-challenge').click()
      await expect(pageA.getByTestId('messenger-activity-modal')).toContainText('Không đặt cược Xu')
      await pageA.getByTestId('challenge-name-input').fill('Thách đấu 7 ngày kỷ luật')
      await pageA.getByTestId('challenge-create-submit').click()
      await expect(pageA.getByTestId('messenger-activity-modal')).toBeHidden({ timeout: 10_000 })
      await pageA.screenshot({ path: path.join(SHOT_DIR, '02-direct-streak-shared-proof.png') })

      // 2. Bob opens Messenger -> selects Alice -> sees Alice's proof, accepts Collab + Challenge, shares his own completed activity -> 1/3!
      await pageB.goto('/messages')
      await expect(pageB.getByTestId('messenger-sidebar')).toBeVisible({ timeout: 15_000 })
      await pageB.getByTestId('messenger-sidebar').getByText(alice.username).first().click()
      await expect(pageB.getByTestId('messenger-activity-proof-image').first()).toBeVisible({ timeout: 15_000 })
      await pageB.getByTestId('activity-collab-accept').click()
      await expect(pageB.getByTestId('activity-collab-accept')).toBeHidden({ timeout: 10_000 })
      await pageB.getByTestId('activity-challenge-accept').click()
      await expect(pageB.getByTestId('activity-challenge-accept')).toBeHidden({ timeout: 10_000 })

      // Bob shares his completed execution -> Day 1 qualifies -> 1/3!
      await pageB.getByTestId('messenger-open-activity-btn').click()
      await pageB.getByTestId('activity-share-completed-submit').click()
      await expect(pageB.getByTestId('messenger-activity-modal')).toBeHidden({ timeout: 10_000 })
      await expect(pageB.getByTestId('live-social-streak-badge').first()).toContainText('1/3', { timeout: 15_000 })

      // Open Details Panel & verify LiveSocialStreakPanel shows 1/3 and 2/2 thành viên
      await pageB.getByTestId('messenger-toggle-details-btn').click()
      await expect(pageB.getByTestId('live-social-streak-panel')).toBeVisible()
      await expect(pageB.getByTestId('live-social-streak-panel')).toContainText('2/2 thành viên')
      await pageB.screenshot({ path: path.join(SHOT_DIR, '03-bob-collab-challenge-details-streak.png') })

      // Pop out Floating Chat -> navigate via SPA link -> open bubble -> verify Social Streak badge renders in Floating Chat
      await pageB.getByTestId('messenger-popout-bubble-btn').click()
      await pageB.getByRole('link', { name: 'Trang chủ', exact: true }).click()
      await expect(pageB.getByTestId('floating-chat-host')).toBeVisible({ timeout: 15_000 })
      await pageB.getByRole('button', { name: new RegExp(`Trò chuyện với ${alice.username}`) }).click()
      await expect(pageB.getByTestId('floating-chat-window')).toBeVisible({ timeout: 15_000 })
      await expect(pageB.getByTestId('floating-chat-window').getByTestId('live-social-streak-badge')).toBeVisible()
      await pageB.screenshot({ path: path.join(SHOT_DIR, '04-floating-chat-streak-cards.png') })

      // 3. Alice visits live TaskDetailPage -> live "Chia sẻ vào Messenger" modal (zero "Mô phỏng cục bộ")
      await pageA.goto(`/work/tasks/${aliceTask.questId}`)
      await expect(pageA.getByTestId('task-detail-social-btn')).toBeVisible({ timeout: 15_000 })
      await pageA.getByTestId('task-detail-social-btn').click()
      await expect(pageA.getByTestId('live-task-share-modal')).toBeVisible()
      await expect(pageA.getByTestId('live-task-share-modal')).not.toContainText('Mô phỏng cục bộ')
      await pageA.screenshot({ path: path.join(SHOT_DIR, '05-task-detail-live-share.png') })
    } finally {
      await ctxA.close()
      await ctxB.close()
    }
  })
})
