import { liveApiBase } from './isolation'
import os from 'node:os'
import { expect, type Page } from '@playwright/test'
import { liveTest as test } from './isolation'
import fs from 'node:fs'
import path from 'node:path'

const API_BASE = liveApiBase()
const SHOT_DIR = path.join(os.tmpdir(), 'lifequest-int01b', process.env.LQ_TEST_NONCE!, 'notifications.live.spec.ts')

interface TestAccount {
  userId: string
  email: string
  username: string
  password: string
  accessToken: string
}

async function apiJson(
  method: string,
  endpoint: string,
  opts: { token?: string; body?: unknown } = {}
): Promise<{ status: number; json: Record<string, unknown> }> {
  const headers: Record<string, string> = {}
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json'
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`
  const res = await fetch(`${API_BASE}${endpoint}`, {
    method,
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
  })
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>
  return { status: res.status, json }
}

async function registerFreshUser(prefix: string): Promise<TestAccount> {
  const uniq = `${Date.now()}_${Math.floor(Math.random() * 10000)}`
  const email = `int02d_e2e_${prefix}_${uniq}@example.com`
  const username = `d_${prefix}_${uniq}`.slice(0, 26)
  const password = 'Password123!'

  const reg = await apiJson('POST', '/auth/register', { body: { email, username, password } })
  expect(reg.status, `register failed: ${JSON.stringify(reg.json)}`).toBe(201)
  const login = await apiJson('POST', '/auth/login', { body: { email, password } })
  expect(login.status, `login failed: ${JSON.stringify(login.json)}`).toBe(200)

  const regData = reg.json.data as { id: string }
  const loginData = login.json.data as { accessToken: string }
  return { userId: regData.id, email, username, password, accessToken: loginData.accessToken }
}

async function loginViaUi(page: Page, email: string, password: string) {
  await page.goto('/login')
  await page.locator('#login-email').fill(email)
  await page.locator('#login-password').fill(password)
  await page.getByTestId('login-submit-btn').click()
  await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 })
}

async function waitForBackendNotifications(token: string, minCount: number) {
  for (let i = 0; i < 30; i++) {
    const res = await apiJson('GET', '/notifications?page=1&limit=20', { token })
    if (res.status === 200 && Number(res.json.unreadCount ?? 0) >= minCount) {
      return
    }
    await new Promise((r) => setTimeout(r, 150))
  }
  throw new Error(`Timed out waiting for ${minCount} persisted notifications`)
}

async function openNotificationCenter(page: Page) {
  await page.getByRole('banner').getByRole('button', { name: /^Thông báo(?: \(|$)/ }).click()
  await page.getByRole('link', { name: 'Xem tất cả thông báo' }).click()
  await expect(page.getByTestId('notifications-center-page')).toHaveAttribute('data-source', 'LIVE')
}

const notificationCards = (page: Page) =>
  page.getByTestId('notifications-center-page').locator('[data-notification-id]')

test.describe('INT-02D Live Notifications & Events E2E (Real Docker Backend + PostgreSQL)', () => {
  test.beforeAll(() => {
    fs.mkdirSync(SHOT_DIR, { recursive: true })
  })

  test('Fox notification CTA opens the live Notification Center', async ({ page }) => {
    const recipient = await registerFreshUser('fox_recipient')
    const sender = await registerFreshUser('fox_sender')
    const request = await apiJson('POST', '/friend-requests', {
      token: sender.accessToken,
      body: { receiverId: recipient.userId }
    })
    expect(request.status).toBe(201)
    await waitForBackendNotifications(recipient.accessToken, 1)
    await loginViaUi(page, recipient.email, recipient.password)
    await page.goto('/')
    const cta = page.getByRole('link', { name: /Xem thông báo/ })
    await expect(cta).toHaveAttribute('href', '/notifications')
    await cta.click()
    await expect(page).toHaveURL(/\/notifications$/)
    await expect(page.getByTestId('notifications-center-page')).toHaveAttribute('data-source', 'LIVE')
    await expect(notificationCards(page)).toHaveCount(1)
  })

  test('Scenario A, B & C: Empty inbox, live EventBus notifications, unread badge, individual read, safe navigation, mark-all-read & reload persistence', async ({
    page
  }) => {
    test.setTimeout(120_000)
    const userA = await registerFreshUser('inbox_a')
    const userB = await registerFreshUser('inbox_b')

    await loginViaUi(page, userA.email, userA.password)

    // 1. Empty inbox state
    await openNotificationCenter(page)
    await expect(page.getByTestId('notifications-empty-state')).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, '01-empty-inbox.png') })
    await page.keyboard.press('Escape')

    // 2. API-driven real domain events (Social/Friends UI not yet integrated)
    const fr = await apiJson('POST', '/friend-requests', {
      token: userB.accessToken,
      body: { receiverId: userA.userId }
    })
    expect(fr.status).toBe(201)
    const reqId = (fr.json.data as { id: string }).id
    expect((await apiJson('POST', `/friend-requests/${reqId}/accept`, { token: userA.accessToken })).status).toBe(200)
    expect(
      (await apiJson('POST', '/pokes', { token: userB.accessToken, body: { receiverId: userA.userId } })).status
    ).toBe(201)
    const post = await apiJson('POST', '/posts', {
      token: userA.accessToken,
      body: { caption: 'INT-02D E2E post', visibility: 'FRIENDS' }
    })
    expect(post.status).toBe(201)
    const postId = (post.json.data as { id: string }).id
    expect(
      (await apiJson('POST', `/posts/${postId}/reactions`, {
        token: userB.accessToken,
        body: { reactionType: 'CELEBRATE' }
      })).status
    ).toBe(200)
    expect(
      (await apiJson('POST', `/posts/${postId}/comments`, {
        token: userB.accessToken,
        body: { content: 'Great progress!' }
      })).status
    ).toBe(201)

    await waitForBackendNotifications(userA.accessToken, 4)

    // 3. Foreground polling updates the authoritative badge without reload.
    const badge = page.getByTestId('header-notifications-bell-btn').getByTestId('header-notifications-badge')
    await expect(badge).toHaveText('4', { timeout: 55_000 })
    await page.reload()
    await expect(badge).toHaveText('4')
    await page.screenshot({ path: path.join(SHOT_DIR, '02-bell-unread-badge.png') })

    // 4. Open Notification Sheet -> verify all 4 real notifications appear
    await openNotificationCenter(page)
    await expect(notificationCards(page)).toHaveCount(4)
    await page.screenshot({ path: path.join(SHOT_DIR, '03-notification-list-unread.png') })

    // The notification survives deletion, then uses the supported safe feed route.
    expect((await apiJson('DELETE', '/posts/' + postId, { token: userA.accessToken })).status).toBe(200)
    expect((await apiJson('GET', '/posts/' + postId, { token: userA.accessToken })).status).toBe(404)
    const commentNotif = page.locator('[data-notification-type="social.comment"]').first()
    await commentNotif.locator('[data-testid^="notif-open-"]').click()
    await expect(page).toHaveURL(new RegExp(`/\\?post=${postId}$`))
    await expect(page.getByTestId('notification-target-post')).toContainText('Bài viết không còn khả dụng')
    await expect(badge).toHaveText('3')
    await page.screenshot({ path: path.join(SHOT_DIR, '04-notification-read-and-notice.png') })

    // 6. Re-open bell & click social.poke -> marks read (3 -> 2) & navigates safely to /work
    await openNotificationCenter(page)
    const pokeNotif = page.locator('[data-notification-type="social.poke"]').first()
    await pokeNotif.locator('[data-testid^="notif-open-"]').click()
    await expect(page).toHaveURL(/\/work/)
    await expect(badge).toHaveText('2')
    await page.screenshot({ path: path.join(SHOT_DIR, '05-supported-destination-navigation.png') })

    // 7. Mark all as read -> badge disappears, Unread filter is empty
    await openNotificationCenter(page)
    await page.getByTestId('notifications-mark-all-read-btn').click()
    await expect(badge).toHaveCount(0)
    await page.getByRole('tab', { name: /Chưa đọc/ }).click()
    await expect(page.getByTestId('notifications-empty-state')).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, '06-mark-all-read.png') })

    // 8. Reload -> read status persists
    await page.reload()
    await expect(page.getByRole('banner').getByRole('button', { name: /^Thông báo(?: \(|$)/ })).toBeVisible()
    await expect(badge).toHaveCount(0)
  })

  test('Scenario D & E: Notification preference persistence, disabled suppression & multi-account isolation (User A -> User B -> User A)', async ({
    page
  }) => {
    const userA = await registerFreshUser('iso_a')
    const userB = await registerFreshUser('iso_b')

    // User B sends friend request to User A -> 1 unread for User A
    const fr = await apiJson('POST', '/friend-requests', {
      token: userB.accessToken,
      body: { receiverId: userA.userId }
    })
    expect(fr.status).toBe(201)
    const reqId = (fr.json.data as { id: string }).id
    await waitForBackendNotifications(userA.accessToken, 1)

    const aNotifsRes = await apiJson('GET', '/notifications?page=1&limit=20', {
      token: userA.accessToken
    })
    const userANotifId = ((aNotifsRes.json.data as Array<{ id: string }>)[0] ?? {}).id
    expect(userANotifId).toBeTruthy()

    // Login as User A -> badge shows 1
    await loginViaUi(page, userA.email, userA.password)
    await expect(page.getByTestId('header-notifications-bell-btn').getByTestId('header-notifications-badge')).toHaveText('1')

    // Navigate to Settings -> Notifications tab -> disable notificationEnabled & save
    await page.goto('/settings')
    await page.getByTestId('settings-tab-notifications').click()
    const toggle = page.getByTestId('settings-notification-enabled-toggle')
    await expect(toggle).toBeChecked()
    await toggle.click({ force: true })
    await expect(toggle).not.toBeChecked()
    await page.getByRole('button', { name: 'Lưu cài đặt' }).click()
    await expect(page.getByTestId('settings-page').getByRole('status')).toContainText('Đã lưu')
    await page.screenshot({ path: path.join(SHOT_DIR, '07-notification-preferences.png') })

    // Reload -> preference persists as false
    await page.reload()
    await page.getByTestId('settings-tab-notifications').click()
    await expect(page.getByTestId('settings-notification-enabled-toggle')).not.toBeChecked()

    // Accept friend request (notifies B) & B pokes A (suppressed because A disabled notifications)
    expect((await apiJson('POST', `/friend-requests/${reqId}/accept`, { token: userA.accessToken })).status).toBe(200)
    expect(
      (await apiJson('POST', '/pokes', { token: userB.accessToken, body: { receiverId: userA.userId } })).status
    ).toBe(201)
    await waitForBackendNotifications(userB.accessToken, 1)
    const suppressed = await apiJson('GET', '/notifications?page=1&limit=20', { token: userA.accessToken })
    expect(suppressed.json.data as unknown[]).toHaveLength(1)

    // User A still has only 1 unread notification (poke was suppressed)
    await openNotificationCenter(page)
    await expect(notificationCards(page)).toHaveCount(1)
    await notificationCards(page).first().locator('[data-testid^="notif-open-"]').click()
    await expect(page.getByTestId('header-notifications-bell-btn').getByTestId('header-notifications-badge')).toHaveCount(0)
    await page.keyboard.press('Escape')

    // Logout User A -> Login User B in same browser
    await page.getByRole('button', { name: /Tài khoản của/ }).click()
    await page.getByRole('menuitem', { name: 'Đăng xuất' }).click()
    await expect(page).toHaveURL(/\/login/)

    await loginViaUi(page, userB.email, userB.password)
    await expect(page.getByTestId('header-notifications-bell-btn').getByTestId('header-notifications-badge')).toHaveText('1')
    await openNotificationCenter(page)
    await expect(notificationCards(page)).toHaveCount(1)
    await expect(page.locator('[data-notification-type="friend.accepted"]')).toHaveCount(1)
    await expect(page.locator(`[data-notification-id="${userANotifId}"]`)).toHaveCount(0)
    await page.keyboard.press('Escape')

    // Unauthorized cross-user markRead rejected by Backend
    const unauth = await apiJson('POST', `/notifications/${userANotifId}/read`, {
      token: userB.accessToken
    })
    expect(unauth.status).toBe(404)

    // Logout User B -> Login User A again -> history & read status persist
    await page.getByRole('button', { name: /Tài khoản của/ }).click()
    await page.getByRole('menuitem', { name: 'Đăng xuất' }).click()
    await expect(page).toHaveURL(/\/login/)

    await loginViaUi(page, userA.email, userA.password)
    await expect(page.getByTestId('header-notifications-bell-btn').getByTestId('header-notifications-badge')).toHaveCount(0)
    await openNotificationCenter(page)
    await expect(notificationCards(page)).toHaveCount(1)
    await expect(notificationCards(page).first()).toHaveAttribute('data-unread', '0')
  })

  test('Scenario F: Controlled error handling on temporary backend failure, clean recovery & missing notification 404', async ({
    page
  }) => {
    const userErr = await registerFreshUser('err')
    await loginViaUi(page, userErr.email, userErr.password)

    // Simulate temporary network/backend unavailability for notifications endpoint
    let failOnce = true
    await page.route('**/api/v1/notifications*', async (route) => {
      if (failOnce) {
        await route.abort('failed')
        return
      }
      await route.continue()
    })

    await page.goto('/notifications')
    await expect(page.getByTestId('notifications-error-banner')).toBeVisible()
    await expect(page.getByTestId('notifications-empty-state')).toHaveCount(0)
    await page.screenshot({ path: path.join(SHOT_DIR, '08-error-and-recovery.png') })

    // Restore connectivity & click Retry -> recovers cleanly to real empty inbox
    failOnce = false
    await page.getByTestId('notifications-error-banner').getByRole('button', { name: /Thử lại/i }).click()
    await expect(page.getByTestId('notifications-empty-state')).toBeVisible()

    // Missing Notification UUID returns 404 NOTIFICATION_NOT_FOUND
    const missing = await apiJson(
      'POST',
      '/notifications/00000000-0000-4000-8000-000000000000/read',
      { token: userErr.accessToken }
    )
    expect(missing.status).toBe(404)
    expect(missing.json.error).toMatchObject({ code: 'NOTIFICATION_NOT_FOUND' })
  })
})
