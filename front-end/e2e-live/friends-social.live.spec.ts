import { liveApiBase } from './isolation'
import { photoFile } from './proofFixture'
import os from 'node:os'
import { expect, type Page } from '@playwright/test'
import { liveTest as test } from './isolation'
import fs from 'node:fs'
import path from 'node:path'

const API_BASE = liveApiBase()
const SHOT_DIR = path.join(os.tmpdir(), 'lifequest-int01b', process.env.LQ_TEST_NONCE!, 'friends-social.live.spec.ts')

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
  const email = `int02e_e2e_${prefix}_${uniq}@example.com`
  const username = `e_${prefix}_${uniq}`.slice(0, 26)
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

async function logoutViaUi(page: Page) {
  await page.getByRole('button', { name: /Tài khoản của/ }).click()
  await page.getByRole('menuitem', { name: 'Đăng xuất' }).click()
  await expect(page).toHaveURL(/\/login/, { timeout: 15_000 })
}

test.describe('INT-02E Friends & Private Social Live E2E (Real Docker Backend + PostgreSQL)', () => {
  test.beforeAll(() => {
    fs.mkdirSync(SHOT_DIR, { recursive: true })
  })

  test('Scenario A & F: User discovery, friend request lifecycle, notification navigation to Friends incoming requests, accept, reload & Poke cooldown', async ({
    page
  }) => {
    const userA = await registerFreshUser('fr_a')
    const userB = await registerFreshUser('fr_b')
    const avatar = await fetch(`${API_BASE}/media/avatar`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${userA.accessToken}`, 'Content-Type': photoFile.mimeType },
      body: photoFile.buffer,
    })
    expect(avatar.status).toBe(200)

    // User A logs in -> /profile -> open Friends tab -> searches User B by username -> sends friend request
    await loginViaUi(page, userA.email, userA.password)
    await page.goto('/')
    await expect(page.getByTestId('social-composer-avatar').locator('img')).toHaveJSProperty('naturalWidth', 320)
    await page.goto('/profile')
    await page.getByTestId('profile-tab-friends').click()
    await expect(page.getByTestId('live-friends-panel')).toBeVisible()

    await page.getByTestId('friend-search-input').fill(userB.username)
    const searchItem = page.locator(`[data-testid="friend-search-item"][data-user-id="${userB.userId}"]`)
    await expect(searchItem).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, '01-user-search.png') })

    await searchItem.getByTestId('search-add-friend-btn').click()
    await expect(page.getByTestId('friends-feedback')).toContainText('Đã gửi lời mời')

    // Check Outgoing request tab
    await page.getByTestId('friends-tab-requests').click()
    await expect(page.getByTestId('outgoing-request-row')).toContainText(userB.username)
    await page.screenshot({ path: path.join(SHOT_DIR, '02-outgoing-request.png') })

    // Logout A -> Login B -> real Notification badge (1) -> click opens incoming requests
    await logoutViaUi(page)
    await loginViaUi(page, userB.email, userB.password)
    await page.goto('/')
    const otherComposer = page.getByTestId('social-composer-avatar')
    await expect(otherComposer).toBeVisible()
    await expect(otherComposer.locator('img')).toHaveCount(0)
    await expect(
      page.getByTestId('header-notifications-bell-btn').getByTestId('header-notifications-badge')
    ).toHaveText('1')
    await page.getByTestId('header-notifications-bell-btn').click()
    await page
      .locator('[data-notification-type="friend.request"] [data-testid^="notif-open-"]')
      .first()
      .click()
    await expect(page).toHaveURL(/\/friends\/requests$/)
    await expect(page.getByTestId(/^incoming-request-card-/).filter({ hasText: userA.username })).toBeVisible()
    await page.goto('/profile')

    // Accept incoming request -> verify accepted friendship persists after reload
    await page.getByTestId('profile-tab-friends').click()
    await page.getByTestId('friends-tab-requests').click()
    const incomingRow = page.getByTestId('incoming-request-row').first()
    await expect(incomingRow).toContainText(userA.username)
    await page.screenshot({ path: path.join(SHOT_DIR, '03-incoming-request.png') })

    await incomingRow.getByTestId('request-accept-btn').click()
    await page.getByTestId('friends-tab-list').click()
    await expect(page.getByTestId('accepted-friend-row')).toContainText(userA.username)
    await expect(page.getByTestId('profile-friends-link')).toContainText('1 bạn bè')
    await page.screenshot({ path: path.join(SHOT_DIR, '04-friends-list-accepted.png') })

    // Reload -> accepted friendship persists
    await page.reload()
    await page.getByTestId('profile-tab-friends').click()
    await expect(page.getByTestId('accepted-friend-row')).toContainText(userA.username)
    await expect(page.getByTestId('accepted-friend-row').locator('img')).toHaveJSProperty('naturalWidth', 320)
    await page.goto('/friends')
    await expect(page.getByTestId(`friend-card-${userA.username}`).locator('img')).toHaveJSProperty('naturalWidth', 320)
    await page.goto('/profile')
    await page.getByTestId('profile-tab-friends').click()

    // Poke -> succeeds first time, second immediate Poke shows honest cooldown alert
    const friendRow = page.getByTestId('accepted-friend-row').first()
    await friendRow.getByTestId('friend-poke-btn').click()
    await expect(page.getByTestId('friends-feedback')).toContainText('Đã gửi Poke')
    await friendRow.getByTestId('friend-poke-btn').click()
    await expect(page.getByTestId('friends-feedback')).toContainText(/cooldown|wait|phút/i)
  })

  test('Scenario B, C, D & E: Private Feed CRUD, Reactions, Comments, Share/Save pending, Unrelated 403, Unfriend revocation & Social Notification', async ({
    page
  }) => {
    test.setTimeout(120_000)
    const userA = await registerFreshUser('soc_a')
    const userB = await registerFreshUser('soc_b')
    const userC = await registerFreshUser('soc_c')

    // Establish A <-> B friendship via real API
    const fr = await apiJson('POST', '/friend-requests', {
      token: userA.accessToken,
      body: { receiverId: userB.userId }
    })
    expect(fr.status).toBe(201)
    expect(
      (await apiJson('POST', `/friend-requests/${(fr.json.data as { id: string }).id}/accept`, {
        token: userB.accessToken
      })).status
    ).toBe(200)

    // User A logs in -> go to / (Social-First Dashboard) -> verify live feed (zero mock preview fixtures)
    await loginViaUi(page, userA.email, userA.password)
    await page.goto('/')
    const feedSection = page.getByTestId('social-feed-section')
    await expect(feedSection).toHaveAttribute('data-live-feed', 'true')
    await expect(feedSection).not.toContainText('Hoàn thành phiên tập trung 25 phút')
    await page.screenshot({ path: path.join(SHOT_DIR, '05-live-feed-initial.png') })

    const postText = `INT-02E Private Journey ${Date.now()}`
    await page.getByTestId('social-composer-input').fill(postText)
    await page.getByTestId('social-visibility-select').selectOption('FRIENDS')
    await page.getByTestId('social-publish-btn').click()

    const postCard = page.getByTestId('live-social-post').first()
    await expect(postCard).toContainText(postText)
    const postId = await postCard.getAttribute('data-post-id')
    expect(postId).toBeTruthy()
    await page.screenshot({ path: path.join(SHOT_DIR, '06-post-composer-and-feed.png') })

    // Edit post via UI & verify reload persistence
    const updatedText = `${postText} (updated)`
    await postCard.getByTestId('post-edit-btn').click()
    await postCard.getByTestId('post-edit-textarea').fill(updatedText)
    await postCard.getByTestId('post-edit-save-btn').click()
    await expect(postCard).toContainText(updatedText)

    // Live Share (via Share Modal UAT-03) & Save actions (INT-01F)
    await expect(page.getByTestId('social-feedback-banner')).toContainText('Đã cập nhật bài viết.')
    await postCard.getByTestId('post-share-btn').click()
    const shareModal = page.getByTestId('share-post-modal')
    await expect(shareModal).toBeVisible()
    await shareModal.getByRole('button', { name: /Chia sẻ lên Bảng tin/i }).click()
    await expect(page.getByTestId('social-feedback-banner')).toContainText('Đã chia sẻ bài viết')
    await postCard.getByTestId('post-save-btn').click()
    await expect(page.getByTestId('social-feedback-banner')).toContainText('Đã lưu bài viết')

    await page.reload()
    await expect(page.locator(`[data-post-id="${postId}"]`)).toContainText(updatedText)

    // Logout A -> Login B (accepted friend) -> sees FRIENDS post, reacts & comments
    await logoutViaUi(page)
    await loginViaUi(page, userB.email, userB.password)
    await page.goto('/')
    const friendPostCard = page.locator(`[data-post-id="${postId}"]`)
    await expect(friendPostCard).toBeVisible()

    // Toggle reaction on -> 1, off -> 0, on -> 1
    await friendPostCard.getByTestId('post-like-btn').click()
    await expect(friendPostCard.getByTestId('post-like-count')).toHaveText('1')
    await page.screenshot({ path: path.join(SHOT_DIR, '07-reaction-state.png') })

    await friendPostCard.getByTestId('post-like-btn').click()
    await expect(friendPostCard.getByTestId('post-like-count')).toHaveText('0')
    await friendPostCard.getByTestId('post-like-btn').click()
    await expect(friendPostCard.getByTestId('post-like-count')).toHaveText('1')

    // Add comment -> count becomes 1 & persists across reload
    await friendPostCard.getByTestId('post-comment-toggle-btn').click()
    await friendPostCard.getByTestId('post-comment-input').fill('Tuyệt vời lắm bạn ơi!')
    const commentResponse = page.waitForResponse(
      (response) => response.request().method() === 'POST' && response.url().endsWith(`/posts/${postId}/comments`)
    )
    await friendPostCard.getByTestId('post-comment-submit-btn').click()
    expect((await commentResponse).status()).toBe(201)
    await expect(friendPostCard.getByTestId('post-comment-item')).toContainText('Tuyệt vời lắm bạn ơi!', { timeout: 20_000 })
    await expect(friendPostCard.getByTestId('post-comment-count')).toHaveText('1')
    await page.screenshot({ path: path.join(SHOT_DIR, '08-comment-list.png') })

    // Logout B -> Login C (unrelated user) -> does NOT see FRIENDS post & direct API returns 403
    await logoutViaUi(page)
    await loginViaUi(page, userC.email, userC.password)
    await page.goto('/')
    await expect(page.locator(`[data-post-id="${postId}"]`)).toHaveCount(0)
    const directC = await apiJson('GET', `/posts/${postId}`, { token: userC.accessToken })
    expect(directC.status).toBe(403)
    await page.goto(`/?post=${postId}`)
    const target = page.getByTestId('notification-target-post')
    await expect(target).toContainText('Bài viết không còn khả dụng')
    await expect(page.locator(`[data-post-id="${postId}"]`)).toHaveCount(0)

    // Logout C -> Login A -> verify real Social notifications -> remove friend B -> B loses access (403) -> delete post
    await logoutViaUi(page)
    await loginViaUi(page, userA.email, userA.password)
    await page.getByTestId('header-notifications-bell-btn').click()
    await expect(page.locator('[data-notification-type="social.comment"]')).toHaveCount(1)
    await expect(page.locator('[data-notification-type="social.reaction"]')).toHaveCount(2)
    await page.screenshot({ path: path.join(SHOT_DIR, '09-social-notification.png') })
    await page.locator('[data-notification-type="social.comment"] [data-testid^="notif-open-"]').click()
    await expect(page.getByTestId('notification-target-post').locator(`[data-post-id="${postId}"]`)).toBeVisible()

    await page.goto('/profile')
    await page.getByTestId('profile-tab-friends').click()
    await page.getByTestId('accepted-friend-row').first().getByTestId('friend-remove-btn').click()
    await expect(page.getByTestId('accepted-friend-row')).toHaveCount(0)

    const revokedB = await apiJson('GET', `/posts/${postId}`, { token: userB.accessToken })
    expect(revokedB.status).toBe(403)

    await page.goto('/')
    await page.locator(`[data-post-id="${postId}"]`).getByTestId('post-delete-btn').click()
    await expect(page.locator(`[data-post-id="${postId}"]`)).toHaveCount(0)
    await page.reload()
    await expect(page.locator(`[data-post-id="${postId}"]`)).toHaveCount(0)
  })

  test('Scenario G: Privacy settings persistence, controlled feed error recovery & multi-account isolation', async ({
    page
  }) => {
    test.setTimeout(120_000)
    const userA = await registerFreshUser('iso_a')
    const userB = await registerFreshUser('iso_b')

    await loginViaUi(page, userA.email, userA.password)

    // Privacy settings update & persistence
    await page.goto('/settings')
    await page.getByTestId('settings-tab-privacy').click()
    await page.locator('#set-privacy').selectOption('PRIVATE')
    await page.getByRole('button', { name: 'Lưu cài đặt' }).click()
    await expect(page.getByTestId('settings-page').getByRole('status')).toContainText('Đã lưu')
    await page.screenshot({ path: path.join(SHOT_DIR, '10-privacy-settings.png') })

    await page.reload()
    await page.getByTestId('settings-tab-privacy').click()
    await expect(page.locator('#set-privacy')).toHaveValue('PRIVATE')

    // Controlled error recovery on temporary feed failure (zero mock fallback)
    let failOnce = true
    await page.route('**/api/v1/feed*', async (route) => {
      if (failOnce) {
        await route.abort('failed')
        return
      }
      await route.continue()
    })
    await page.goto('/')
    await expect(page.getByTestId('social-feed-error')).toBeVisible()
    await expect(page.getByTestId('social-feed-empty')).toHaveCount(0)

    failOnce = false
    await page.getByTestId('social-feed-error').getByRole('button', { name: /Thử lại/i }).click()
    await expect(page.getByTestId('social-feed-error')).toHaveCount(0)
    await expect(page.getByTestId('social-feed-section')).toHaveAttribute('data-live-feed', 'true')

    // Create private post as A -> switch to B -> zero leakage
    await page.getByTestId('social-composer-input').fill('User A Private Secret Note')
    await page.getByTestId('social-visibility-select').selectOption('PRIVATE')
    await page.getByTestId('social-publish-btn').click()
    await expect(page.getByTestId('live-social-post').first()).toContainText('User A Private Secret Note')

    await logoutViaUi(page)
    await loginViaUi(page, userB.email, userB.password)
    await page.goto('/')
    await expect(page.getByTestId('social-feed-section')).not.toContainText('User A Private Secret Note')
  })
})

test('INT-01B: three-account Friends lifecycle and account isolation', async ({ page, browser, baseURL }) => {
  const [a, b, c] = await Promise.all(['r2a', 'r2b', 'r2c'].map(registerFreshUser))
  const bContext = await browser.newContext({ baseURL, serviceWorkers: 'block' })
  await bContext.route('**/*', (route) => {
    const url = new URL(route.request().url())
    return url.origin === new URL(baseURL!).origin ? route.continue() : route.abort('blockedbyclient')
  })
  const bPage = await bContext.newPage()
  try {
    await loginViaUi(page, a.email, a.password)
    await loginViaUi(bPage, b.email, b.password)

    const searchB = async () => {
      await page.goto('/friends')
      await page.getByTestId('friends-search-input').fill(b.username)
      await expect(page.getByTestId('search-person-card-' + b.username)).toBeVisible()
    }
    const sendB = async () => {
      await searchB()
      await page.getByTestId('search-send-req-' + b.username).click()
      await expect(page.getByTestId('search-cancel-req-' + b.username)).toBeVisible()
    }
    const incoming = bPage.getByTestId('incoming-request-card-' + a.username)
    await sendB()
    await bPage.goto('/friends/requests')
    await expect(incoming).toBeVisible()
    await page.getByTestId('search-cancel-req-' + b.username).click()
    await expect(page.getByTestId('search-send-req-' + b.username)).toBeVisible()
    await bPage.reload()
    await expect(bPage.getByTestId('requests-incoming-empty')).toBeVisible()
    await expect(incoming).toHaveCount(0)

    await sendB()
    await bPage.reload()
    await bPage.getByTestId('decline-request-btn-' + a.username).click()
    await expect(incoming).toHaveCount(0)
    await sendB()
    await bPage.reload()
    await bPage.getByTestId('accept-request-btn-' + a.username).click()
    await expect(incoming).toHaveCount(0)
    await bPage.goto('/friends')
    await expect(bPage.getByTestId('friend-card-' + a.username)).toBeVisible()
    await page.goto('/friends')
    const friendB = page.getByTestId('friend-card-' + b.username)
    await expect(friendB).toBeVisible()
    await friendB.locator('a[href="/profile/' + b.userId + '"]').first().click()
    await expect(page.getByTestId('live-friend-profile')).toContainText(b.username)
    await page.goto('/friends')
    await page.getByTestId('friend-menu-btn-' + b.username).click()
    await page.getByTestId('friend-unfriend-btn-' + b.username).click()
    await page.getByTestId('confirm-unfriend-btn').click()
    await expect(friendB).toHaveCount(0)

    await searchB()
    await page.getByTestId('search-block-' + b.username).click()
    await page.getByTestId('confirm-block-btn').click()
    await expect(page.getByTestId('search-person-card-' + b.username)).toHaveCount(0)
    const prohibited = await apiJson('POST', '/friend-requests', {
      token: b.accessToken, body: { receiverId: a.userId }
    })
    expect(prohibited.status).toBe(403)
    expect((await apiJson('GET', '/friends/blocked', { token: c.accessToken })).json.data).toEqual([])
    expect((await apiJson('POST', '/friends/' + b.userId + '/unblock', { token: c.accessToken })).status).toBe(404)

    await page.goto('/friends')
    await page.getByTestId('friends-open-blocked-btn').click()
    await expect(page.getByTestId('blocked-user-row-' + b.username)).toBeVisible()
    await page.getByTestId('friends-blocked-dialog').getByRole('button', { name: 'Đóng', exact: true }).last().click()
    await logoutViaUi(page)
    await loginViaUi(page, c.email, c.password)
    await page.goto('/friends')
    await page.getByTestId('friends-open-blocked-btn').click()
    await expect(page.getByTestId('friends-blocked-dialog')).toContainText('Chưa có ai')
    await expect(page.getByTestId('blocked-user-row-' + b.username)).toHaveCount(0)

    await page.getByTestId('friends-blocked-dialog').getByRole('button', { name: 'Đóng', exact: true }).last().click()
    await logoutViaUi(page)
    await loginViaUi(page, a.email, a.password)
    await page.goto('/friends')
    await page.getByTestId('friends-open-blocked-btn').click()
    await expect(page.getByTestId('blocked-user-row-' + b.username)).toBeVisible()
    await page.getByTestId('unblock-btn-' + b.username).click()
    await expect(page.getByTestId('friends-blocked-dialog')).toContainText('Chưa có ai')
    await page.reload()
    await page.getByTestId('friends-open-blocked-btn').click()
    await expect(page.getByTestId('friends-blocked-dialog')).toContainText('Chưa có ai')
    expect((await apiJson('GET', '/friends', { token: a.accessToken })).json.data).toEqual([])
    expect((await apiJson('GET', '/friends/blocked', { token: a.accessToken })).json.data).toEqual([])
  } finally {
    await bContext.close()
  }
})
