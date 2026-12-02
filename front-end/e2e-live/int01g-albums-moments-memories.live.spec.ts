import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from '@playwright/test'
import { makeUniquePngBuffer } from './proofFixture'

const API = 'http://127.0.0.1:5175/api/v1'
const SHOT_DIR = path.resolve(process.cwd(), '../docs/integration/screenshots/int01g')

test.describe('INT-01G Live E2E — Albums, Media & Proof Library, Moments, Memories & Friend ACL', () => {
  test('Full Owner + Friend end-to-end journey with reload persistence and Saved Posts preservation', async ({
    page,
    browser,
  }) => {
    test.setTimeout(120_000)
    fs.mkdirSync(SHOT_DIR, { recursive: true })

    const suffix = `${Date.now()}_${Math.floor(Math.random() * 1000)}`
    const alice = {
      username: `i01g_a_${suffix}`,
      email: `i01g_a_${suffix}@qa.example.com`,
      password: 'Password123!',
    }
    const bob = {
      username: `i01g_b_${suffix}`,
      email: `i01g_b_${suffix}@qa.example.com`,
      password: 'Password123!',
    }

    // 1. Register & login Alice and Bob, establish friendship
    expect((await page.request.post(`${API}/auth/register`, { data: alice })).status()).toBe(201)
    const loginA = (await (await page.request.post(`${API}/auth/login`, {
      data: { email: alice.email, password: alice.password },
    })).json()).data
    const tokenA = loginA.accessToken as string
    const idA = loginA.user.id as string

    expect((await page.request.post(`${API}/auth/register`, { data: bob })).status()).toBe(201)
    const loginB = (await (await page.request.post(`${API}/auth/login`, {
      data: { email: bob.email, password: bob.password },
    })).json()).data
    const tokenB = loginB.accessToken as string
    const idB = loginB.user.id as string

    const frReq = await page.request.post(`${API}/friend-requests`, {
      headers: { Authorization: `Bearer ${tokenA}` },
      data: { receiverId: idB },
    })
    const frId = (await frReq.json()).data.id as string
    await page.request.post(`${API}/friend-requests/${frId}/accept`, {
      headers: { Authorization: `Bearer ${tokenB}` },
    })

    // 2. Seed a real completed Task with Proof Photo for Alice + an extra owned social photo + Bob's post saved by Alice
    const questTitle = `Chạy bộ buổi sáng ${suffix.slice(-4)}`
    const qRes = await page.request.post(`${API}/quests`, {
      headers: { Authorization: `Bearer ${tokenA}` },
      data: { title: questTitle, type: 'SIMPLE', priority: 2 },
    })
    expect(qRes.status()).toBe(201)
    const questId = (await qRes.json()).data.id as string

    const exRes = await page.request.post(`${API}/executions`, {
      headers: { Authorization: `Bearer ${tokenA}` },
      data: { questId },
    })
    const executionId = (await exRes.json()).data.id as string
    await page.request.post(`${API}/executions/${executionId}/start`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    })

    const proofBuf = makeUniquePngBuffer(`int01g-proof-${suffix}`, 96, 96)
    const proofPut = await page.request.put(`${API}/media/executions/${executionId}/proof`, {
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'image/png' },
      data: proofBuf,
    })
    expect(proofPut.status()).toBe(200)
    const proofMediaId = (await proofPut.json()).data.mediaId as string

    const completeRes = await page.request.post(`${API}/executions/${executionId}/complete`, {
      headers: { Authorization: `Bearer ${tokenA}` },
      data: {},
    })
    expect(completeRes.status()).toBe(200)

    const socialBuf = makeUniquePngBuffer(`int01g-social-${suffix}`, 96, 96)
    const socialUp = await page.request.post(`${API}/media/social`, {
      headers: { Authorization: `Bearer ${tokenA}`, 'Content-Type': 'image/png' },
      data: socialBuf,
    })
    expect(socialUp.status()).toBe(201)
    const socialMediaId = (await socialUp.json()).data.id as string

    const bobPostCaption = `Bài viết của Bob được Alice lưu ${suffix.slice(-4)}`
    const bobPost = await page.request.post(`${API}/posts`, {
      headers: { Authorization: `Bearer ${tokenB}` },
      data: { caption: bobPostCaption, visibility: 'FRIENDS' },
    })
    const bobPostId = (await bobPost.json()).data.id as string
    await page.request.post(`${API}/posts/${bobPostId}/save`, {
      headers: { Authorization: `Bearer ${tokenA}` },
    })

    // 3. Login as Alice in browser (Desktop 1440x900)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/login')
    await page.locator('#login-email').fill(alice.email)
    await page.locator('#login-password').fill(alice.password)
    await page.getByTestId('login-submit-btn').click()
    await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 })

    // 4. Open Owner Profile -> Album tab
    await page.goto('/profile')
    await page.getByTestId('profile-tab-album').click()
    await expect(page.getByTestId('live-owner-albums-hub')).toBeVisible({ timeout: 10_000 })

    // Create Private-only album ("Nhật ký mật")
    await page.getByTestId('int01g-open-create-album').click()
    await page.getByTestId('int01g-album-title-input').fill('Nhật ký mật')
    await page.getByTestId('int01g-create-album-submit').click()
    await expect(page.getByTestId('int01g-album-detail')).toBeVisible({ timeout: 10_000 })
    await page.getByTestId('int01g-album-back').click()

    // Create Main Album ("Hành trình tháng 12") — default PRIVATE first
    await page.getByTestId('int01g-open-create-album').click()
    await page.getByTestId('int01g-album-title-input').fill('Hành trình tháng 12')
    await page.getByTestId('int01g-album-desc-input').fill('Ảnh minh chứng và khoảnh khắc thật')
    await page.getByTestId('int01g-create-album-submit').click()
    await expect(page.getByTestId('int01g-album-detail')).toBeVisible({ timeout: 10_000 })

    // Add existing completion proof & social photo from Library Picker
    await page.getByTestId('int01g-open-library-picker').click()
    await expect(page.getByTestId('int01g-library-picker')).toBeVisible()
    await page.getByTestId(`int01g-picker-add-${proofMediaId}`).click()
    await expect(page.getByTestId(`int01g-album-photo-${proofMediaId}`)).toBeVisible({ timeout: 10_000 })
    await page.getByTestId(`int01g-picker-add-${socialMediaId}`).click()
    await expect(page.getByTestId(`int01g-album-photo-${socialMediaId}`)).toBeVisible({ timeout: 10_000 })

    // Select cover photo & verify cover badge
    await page.getByTestId(`int01g-set-cover-${socialMediaId}`).click()
    await expect(page.getByTestId('int01g-albums-notice')).toContainText('ảnh bìa', { timeout: 10_000 })
    await expect(page.getByTestId('int01g-album-cover-badge')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('int01g-album-items-grid')).toBeVisible({ timeout: 10_000 })

    // Capture Owner Album Detail desktop screenshot
    await page.screenshot({ path: path.join(SHOT_DIR, '01-owner-album-detail-desktop.png'), fullPage: false })

    // View photo in Lightbox and close
    await page.getByTestId(`int01g-album-photo-${proofMediaId}`).click()
    await expect(page.getByTestId('int01g-media-lightbox')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('int01g-lightbox-img')).toBeVisible({ timeout: 10_000 })
    await page.getByTestId('int01g-lightbox-close').click()
    await expect(page.getByTestId('int01g-media-lightbox')).toBeHidden()

    // Remove proof from album -> verify proof STILL intact in Proof Photo Library!
    await page.getByTestId(`int01g-remove-item-${proofMediaId}`).click()
    await expect(page.getByTestId(`int01g-album-photo-${proofMediaId}`)).toBeHidden({ timeout: 10_000 })

    // Share album with Friends
    await page.getByTestId('int01g-toggle-album-visibility').click()
    await expect(page.getByTestId('int01g-albums-notice')).toContainText('Bạn bè')

    // Verify Proof Photo Library STILL contains the removed proof photo!
    await page.getByTestId('int01g-subtab-proofs').click()
    await expect(page.getByTestId('int01g-proof-library-view')).toBeVisible()
    await expect(page.locator(`[data-testid="int01g-proof-item"][data-media-id="${proofMediaId}"]`)).toBeVisible({
      timeout: 10_000,
    })

    // 5. Reload and verify persistence
    await page.reload()
    await page.getByTestId('profile-tab-album').click()
    await expect(page.getByTestId('int01g-albums-grid')).toContainText('Hành trình tháng 12')
    await expect(page.getByTestId('int01g-albums-grid')).toContainText('Bạn bè')

    // 6. Owner Profile -> Moments tab: create Moment from owned library & verify in history
    await page.getByTestId('profile-tab-moments').click()
    await expect(page.getByTestId('live-owner-moments-hub')).toBeVisible({ timeout: 10_000 })
    await page.getByTestId('int01g-moment-pick-library-btn').click()
    await page.getByTestId(`int01g-moment-pick-${socialMediaId}`).click()
    const momentCaption = `Hoàng hôn sau buổi chạy ${suffix.slice(-4)}`
    await page.getByTestId('int01g-moment-caption-input').fill(momentCaption)
    await page.getByTestId('int01g-moment-submit').click()
    await expect(page.getByTestId('int01g-moments-notice')).toContainText('Moment', { timeout: 10_000 })

    await page.getByTestId('int01g-moments-tab-mine').click()
    await expect(page.getByTestId('int01g-moments-grid')).toContainText(momentCaption)
    await page.screenshot({ path: path.join(SHOT_DIR, '02-owner-moments-desktop.png'), fullPage: false })

    // 7. Verify Saved Posts tab still works privately
    await page.getByTestId('profile-tab-saved').click()
    await expect(page.getByText(bobPostCaption)).toBeVisible({ timeout: 10_000 })

    // 8. Browse Memories & navigate to historical Task detail
    await page.getByTestId('profile-tab-album').click()
    await page.getByTestId('int01g-subtab-memories').click()
    await expect(page.getByTestId('int01g-memories-list')).toContainText(questTitle, { timeout: 10_000 })
    await expect(page.getByTestId('int01g-memories-list')).toContainText(momentCaption)
    await page.screenshot({ path: path.join(SHOT_DIR, '03-owner-memories-desktop.png'), fullPage: false })

    await page.getByTestId(`int01g-memory-link-${questId}`).click()
    await expect(page).toHaveURL(new RegExp(`/work/tasks/${questId}`), { timeout: 10_000 })

    // 9. Second browser context: Bob logs in, sees Alice's Moment on Dashboard & authorized Album/Moment on Friend Profile
    const bobCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const bobPage = await bobCtx.newPage()
    try {
      await bobPage.goto('/login')
      await bobPage.locator('#login-email').fill(bob.email)
      await bobPage.locator('#login-password').fill(bob.password)
      await bobPage.getByTestId('login-submit-btn').click()
      await expect(bobPage).not.toHaveURL(/\/login/, { timeout: 15_000 })

      // Dashboard Friends' Moments strip shows Alice's real Moment
      await bobPage.goto('/')
      await expect(bobPage.getByTestId('dashboard-moments-strip')).toBeVisible({ timeout: 10_000 })
      await expect(bobPage.getByTestId('dashboard-moments-strip')).toContainText(momentCaption)

      // Friend Profile (/profile/:idA) -> Album tab
      await bobPage.goto(`/profile/${idA}`)
      await expect(bobPage.getByTestId('live-friend-profile')).toBeVisible({ timeout: 10_000 })
      await bobPage.getByRole('tab', { name: /^Album$/i }).click()
      await expect(bobPage.getByTestId('friend-profile-albums-panel')).toBeVisible({ timeout: 10_000 })
      await expect(bobPage.getByTestId('friend-albums-grid')).toContainText('Hành trình tháng 12')
      // Private album MUST remain hidden!
      await expect(bobPage.getByTestId('friend-albums-grid')).not.toContainText('Nhật ký mật')
      // Open shared album and verify photo renders with ZERO owner edit/delete buttons
      await bobPage.getByTestId('friend-album-card').filter({ hasText: 'Hành trình tháng 12' }).click()
      await expect(bobPage.getByTestId('friend-album-items-grid')).toBeVisible({ timeout: 10_000 })
      await expect(bobPage.getByTestId('friend-album-photo-card')).toHaveCount(1)
      await expect(bobPage.getByTestId('int01g-delete-album-btn')).toHaveCount(0)
      await bobPage.screenshot({ path: path.join(SHOT_DIR, '04-friend-album-detail-desktop.png'), fullPage: false })

      // Friend Profile -> Moments tab (narrower viewport 900x760 check)
      await bobPage.setViewportSize({ width: 900, height: 760 })
      await bobPage.getByRole('tab', { name: /^Moments$/i }).click()
      await expect(bobPage.getByTestId('friend-profile-moments-panel')).toBeVisible({ timeout: 10_000 })
      await expect(bobPage.getByTestId('friend-moments-grid')).toContainText(momentCaption)
      await bobPage.screenshot({ path: path.join(SHOT_DIR, '05-friend-moments-narrow.png'), fullPage: false })
    } finally {
      await bobCtx.close()
    }
  })
})
