import os from 'node:os'
import { expect } from '@playwright/test'
import { liveTest as test } from './isolation'
import fs from 'node:fs'
import path from 'node:path'

const SHOT_DIR = path.join(os.tmpdir(), 'lifequest-int01b', process.env.LQ_TEST_NONCE!, 'auth-profile-settings.live.spec.ts')
fs.mkdirSync(SHOT_DIR, { recursive: true })

const RUN_ID = String(Date.now()).slice(-7)
const USER_A = {
  email: `int02a.a.${RUN_ID}@example.com`,
  username: `int02a_a_${RUN_ID}`,
  password: 'Password123!',
  displayName: `Explorer A ${RUN_ID}`,
  title: 'Master Quest Builder',
  bio: `Live PostgreSQL bio for User A (${RUN_ID})`
}
const USER_B = {
  email: `int02a.b.${RUN_ID}@example.com`,
  username: `int02a_b_${RUN_ID}`,
  password: 'Password123!'
}

async function registerThroughUi(
  page: import('@playwright/test').Page,
  user: { email: string; username: string; password: string },
  captureShot = false
) {
  await page.goto('/register')
  await expect(page.getByTestId('register-wizard')).toBeVisible()
  if (captureShot) {
    await page.screenshot({ path: path.join(SHOT_DIR, '02-register.png'), fullPage: false })
  }
  await page.getByTestId('register-skip-survey-btn').click()
  await page.locator('#reg-email').fill(user.email)
  await page.locator('#reg-username').fill(user.username)
  await page.getByTestId('register-continue-btn').click()
  await page.locator('#reg-password').fill(user.password)
  await page.locator('#reg-confirm').fill(user.password)
  await page.getByTestId('register-submit-btn').click()
}

test.describe('INT-02A Live Browser E2E (Real Docker Backend + PostgreSQL)', () => {
  test('Interrupted reload and a transient refresh failure preserve a valid tab session', async ({ page, context }) => {
    test.setTimeout(120_000)
    const user = { ...USER_B, email: `reload.${RUN_ID}@example.com`, username: `reload_${RUN_ID}` }
    await registerThroughUi(page, user)
    await expect(page).toHaveURL(/\/login/)
    const login = async (tab: import('@playwright/test').Page) => {
      await tab.goto('/login')
      await tab.locator('#login-email').fill(user.email)
      await tab.locator('#login-password').fill(user.password)
      await tab.getByTestId('login-submit-btn').click()
      await expect(tab).toHaveURL(/\/work\/tasks/)
    }
    await login(page)
    const secondTab = await context.newPage()
    await login(secondTab)
    await page.goto('/profile')
    await expect(page.getByTestId('profile-display-name')).toHaveText(user.username, { timeout: 20_000 })
    const endpoint = '**/api/v1/auth/refresh'
    let interrupted = false
    let failedOnce = false
    await page.route(endpoint, async (route) => {
      if (!interrupted) {
        interrupted = true
        await new Promise((resolve) => setTimeout(resolve, 600))
        await route.continue().catch(() => undefined)
      } else if (!failedOnce) {
        failedOnce = true
        await route.fulfill({ status: 503, body: 'Temporary QA outage' })
      } else {
        await route.continue()
      }
    })
    const pending = page.waitForRequest((request) => request.url().endsWith('/auth/refresh'))
    await page.reload({ waitUntil: 'domcontentloaded' })
    await pending
    await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('profile-display-name')).toHaveText(user.username, { timeout: 20_000 })
    expect(failedOnce).toBe(true)
    for (let reload = 0; reload < 3; reload++) await page.reload({ waitUntil: 'domcontentloaded' })
    await expect(page.getByTestId('profile-display-name')).toHaveText(user.username, { timeout: 20_000 })
    await secondTab.goto('/profile')
    await expect(secondTab.getByTestId('profile-display-name')).toHaveText(user.username, { timeout: 20_000 })
  })

  test('Full Auth, Session Restore, Profile, Settings, Logout & Multi-Account Isolation', async ({ page }) => {
    test.setTimeout(120_000)
    // 1. Register User A through real UI
    await registerThroughUi(page, USER_A, true)
    await expect(page).toHaveURL(/\/login/)
    await expect(page.getByTestId('login-registered-alert')).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, '01-login.png'), fullPage: false })

    // 2. Duplicate registration rejected by real Backend (409)
    await registerThroughUi(page, { ...USER_A, username: `dup_${RUN_ID}` })
    await expect(page.getByTestId('register-submit-error')).toBeVisible()

    // 3. Invalid credentials rejected on /login (401)
    await page.goto('/login')
    await page.locator('#login-email').fill(USER_A.email)
    await page.locator('#login-password').fill('WrongPassword!')
    await page.getByTestId('login-submit-btn').click()
    await expect(page.getByTestId('login-submit-error')).toBeVisible()

    // 4. Valid Login as User A -> navigates to authenticated workspace
    await page.locator('#login-password').fill(USER_A.password)
    await page.getByTestId('login-submit-btn').click()
    await expect(page).toHaveURL(/\/work\/tasks/)

    // Verify Dashboard shows real authenticated User A identity
    await page.goto('/')
    await expect(page.locator('body')).toContainText(USER_A.username)
    await page.screenshot({ path: path.join(SHOT_DIR, '03-dashboard.png'), fullPage: false })

    // 5. Edit Profile via /settings -> Hồ sơ -> persists to PostgreSQL
    await page.goto('/settings')
    await expect(page.getByTestId('settings-page')).toBeVisible()
    await page.getByRole('button', { name: 'Hồ sơ' }).click()
    await page.locator('#prof-name').fill(USER_A.displayName)
    await page.locator('#prof-title').fill(USER_A.title)
    await page.locator('#prof-bio').fill(USER_A.bio)
    await page.getByRole('button', { name: 'Lưu hồ sơ' }).click()
    await expect(page.getByText('Đã lưu thông tin hồ sơ thành công.')).toBeVisible()

    // 6. Edit Settings via /settings -> Cài đặt riêng -> persists to PostgreSQL
    await page.getByRole('button', { name: 'Cài đặt riêng' }).click()
    await page.locator('#set-lang').selectOption('en')
    await page.locator('#set-tz').fill('Asia/Tokyo')
    await page.getByRole('button', { name: 'Lưu cài đặt' }).click()
    await expect(page.getByText('Đã lưu thay đổi cài đặt thành công.')).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, '05-settings.png'), fullPage: false })

    // 7. Verify Profile reflects saved real data
    await page.goto('/profile')
    await expect(page.getByTestId('profile-page')).toBeVisible()
    await expect(
      page.getByTestId('profile-page').getByRole('heading', { name: USER_A.displayName, exact: true })
    ).toBeVisible()
    await expect(page.getByTestId('profile-bio')).toContainText(USER_A.bio)
    await page.screenshot({ path: path.join(SHOT_DIR, '04-profile.png'), fullPage: false })

    // 8. Full Page Reload -> Session restored via POST /auth/refresh + GET /users/me
    await page.reload()
    await expect(page).toHaveURL(/\/profile/)
    await expect(
      page.getByTestId('profile-page').getByRole('heading', { name: USER_A.displayName, exact: true })
    ).toBeVisible()
    await expect(page.getByTestId('profile-bio')).toContainText(USER_A.bio)

    // Reload /settings -> Settings persisted
    await page.goto('/settings')
    await page.reload()
    await expect(page.locator('#set-lang')).toHaveValue('en')
    await expect(page.locator('#set-tz')).toHaveValue('Asia/Tokyo')

    // The Profile drawer must persist through its own real PATCH, then survive reload and login.
    const drawerName = `${USER_A.displayName} drawer`
    await page.goto('/profile')
    await page.getByTestId('profile-hero-edit-btn').click()
    await page.locator('#edit-display-name').fill(drawerName)
    await page.getByTestId('profile-avatar-file-input').setInputFiles({
      name: 'avatar.png',
      mimeType: 'image/png',
      buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACAAAAAQCAIAAAD4YuoOAAAAHklEQVR4nGMQ8XhAU8QwasGoBaMWjFowasGDIWABAJ42eB/8YYTCAAAAAElFTkSuQmCC', 'base64')
    })
    const drawerImage = page.getByRole('img', { name: 'Ảnh đại diện cá nhân' })
    await expect(drawerImage).toHaveAttribute('src', /^data:image\//)
    await expect(drawerImage).toHaveJSProperty('naturalWidth', 320)
    await expect(drawerImage).toHaveJSProperty('naturalHeight', 320)
    const profileEndpoint = '**/api/v1/users/me'
    await page.route(profileEndpoint, async (route) => {
      if (route.request().method() === 'PATCH') {
        await route.fulfill({ status: 503, json: { error: { message: 'QA profile unavailable' } } })
      } else {
        await route.continue()
      }
    })
    await page.getByTestId('profile-save-btn').click()
    await expect(page.getByTestId('profile-edit-modal').getByRole('alert')).toContainText('QA profile unavailable')
    await expect(page.locator('#edit-display-name')).toHaveValue(drawerName)
    await expect(page.getByTestId('profile-display-name')).toHaveText(USER_A.displayName)
    await page.unroute(profileEndpoint)
    await page.getByTestId('profile-save-btn').click()
    await expect(page.getByTestId('profile-edit-modal')).toHaveCount(0)
    const headerAvatar = page.getByTestId('desktop-header-profile-btn').locator('img')
    await expect(headerAvatar).toHaveAttribute('src', /^blob:/)
    await expect(page.getByTestId('profile-avatar').locator('img')).toHaveJSProperty('naturalWidth', 320)
    await page.reload()
    await expect(headerAvatar).toHaveJSProperty('naturalWidth', 320)
    await expect(page.getByTestId('profile-avatar').locator('img')).toHaveJSProperty('naturalWidth', 320)
    const previousAvatar = await headerAvatar.getAttribute('src')
    await page.getByTestId('profile-quick-avatar-input').setInputFiles({
      name: 'replacement.png',
      mimeType: 'image/png',
      buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACAAAAAQCAIAAAD4YuoOAAAAHklEQVR4nGMQ8XhAU8QwasGoBaMWjFowasGDIWABAJ42eB/8YYTCAAAAAElFTkSuQmCC', 'base64')
    })
    await expect(headerAvatar).not.toHaveAttribute('src', previousAvatar!)
    await expect(headerAvatar).toHaveJSProperty('naturalWidth', 320)
    await page.goto('/')
    await expect(page.getByTestId('social-composer-avatar').locator('img')).toHaveJSProperty('naturalWidth', 320)
    await page.reload()
    await expect(page.getByTestId('social-composer-avatar').locator('img')).toHaveJSProperty('naturalWidth', 320)
    await page.goto('/profile')
    await page.getByTestId('profile-hero-edit-btn').click()
    await page.getByTestId('profile-avatar-remove-custom-btn').click()
    await page.getByTestId('profile-avatar-confirm-remove-btn').click()
    await page.getByTestId('profile-save-btn').click()
    await expect(headerAvatar).toHaveCount(0)
    await expect(page.getByTestId('profile-avatar').locator('img')).toHaveCount(0)
    await page.reload()
    await expect(page.getByTestId('profile-display-name')).toHaveText(drawerName)

    // 9. Logout through UI -> clears sessionStorage & blocks strict protected route
    await page.goto('/settings')
    await page.getByRole('button', { name: 'Đăng xuất' }).click()
    await expect(page).toHaveURL(/\/login/)
    const storedAfterLogout = await page.evaluate(() =>
      window.sessionStorage.getItem('lq_session_refresh_token')
    )
    expect(storedAfterLogout).toBeNull()

    await page.goto('/settings?authGuard=strict')
    await expect(page).toHaveURL(/\/login\?redirect=%2Fsettings/)

    await page.locator('#login-email').fill(USER_A.email)
    await page.locator('#login-password').fill(USER_A.password)
    await page.getByTestId('login-submit-btn').click()
    await expect(page).toHaveURL(/\/settings$/)
    await page.goto('/profile')
    await expect(page.getByTestId('profile-display-name')).toHaveText(drawerName)
    await page.goto('/settings')
    await page.getByRole('button', { name: 'Đăng xuất' }).click()
    await expect(page).toHaveURL(/\/login/)

    // 10. Multi-Account Isolation: Register & Login User B in same browser
    await registerThroughUi(page, USER_B)
    await expect(page).toHaveURL(/\/login/)
    await page.locator('#login-email').fill(USER_B.email)
    await page.locator('#login-password').fill(USER_B.password)
    await page.getByTestId('login-submit-btn').click()
    await expect(page).toHaveURL(/\/work\/tasks/)

    // Verify User B sees own identity and ZERO User A data
    await page.goto('/profile')
    await expect(
      page.getByTestId('profile-page').getByRole('heading', { name: USER_B.username, exact: true })
    ).toBeVisible()
    await expect(page.locator('body')).not.toContainText(USER_A.displayName)
    await expect(page.locator('body')).not.toContainText(USER_A.bio)

    await page.goto('/settings')
    await expect(page.locator('#set-lang')).toHaveValue('vi')
    await expect(page.locator('#set-tz')).toHaveValue('UTC')

    // 11. Revoked / Invalid refresh token on reload -> expires session cleanly
    await page.evaluate(() => {
      window.sessionStorage.setItem('lq_session_refresh_token', 'invalid.revoked.token')
    })
    await page.goto('/settings?authGuard=strict')
    await page.reload()
    await expect(page).toHaveURL(/\/login/)
    await expect(page.getByTestId('login-expired-alert')).toBeVisible()
  })
})
