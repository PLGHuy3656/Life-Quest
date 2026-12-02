import fs from 'node:fs'
import path from 'node:path'
import { test, expect } from '@playwright/test'
import { makeUniquePngBuffer } from './proofFixture'

const API = 'http://127.0.0.1:5175/api/v1'
const SHOT_DIR = path.resolve(process.cwd(), '../docs/integration/screenshots/merge04a_uat_r1')

test.describe('INT-01G Live E2E — Restored Original Album, Media & Proof Library, Moments, Memories & Friend ACL', () => {
  test('Full Owner + Friend end-to-end journey on restored ClothCover Album & OpenBookView with reload persistence', async ({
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

    // 2. Seed a real completed Task with Proof Photo for Alice + extra owned social photo + Bob's saved post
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

    // 4. Open restored /album (ClothCover bookshelf)
    await page.goto('/album')
    await expect(page.getByTestId('album-overview-view')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('album-card-auto-proofs')).toBeVisible()

    // Create Private-only album ("Nhật ký mật")
    await page.getByTestId('album-create-btn').click()
    await expect(page.getByTestId('album-form-modal')).toBeVisible()
    await page.getByLabel('Tên album').fill('Nhật ký mật')
    await page.getByTestId('album-form-modal').getByRole('radio', { name: /Chỉ mình tôi/i }).click()
    await page.getByTestId('album-form-modal').getByRole('button', { name: /Tạo album/i }).click()
    await expect(page.getByTestId('open-book-view')).toBeVisible({ timeout: 10_000 })

    // Create Friends-shared album ("Hành trình tháng 12")
    await page.goto('/album')
    await page.getByTestId('album-create-btn').click()
    await page.getByLabel('Tên album').fill('Hành trình tháng 12')
    await page.getByLabel('Mô tả').fill('Ảnh minh chứng và khoảnh khắc thật')
    await page.getByTestId('album-form-modal').getByRole('radio', { name: /Bạn bè/i }).click()
    await page.getByTestId('album-form-modal').getByRole('button', { name: /Tạo album/i }).click()
    await expect(page.getByTestId('open-book-view')).toBeVisible({ timeout: 10_000 })

    // Add proof & social photo from Library Picker inside OpenBookView
    await page.getByTestId('album-add-from-library-btn').click()
    await expect(page.getByTestId('album-library-picker')).toBeVisible()
    await page.getByTestId('album-library-picker').getByRole('button', { name: /\+ Thêm vào sổ/i }).first().click()
    await expect(page.getByTestId('live-album-items-strip')).toContainText('1 ảnh', { timeout: 10_000 })
    await page.getByTestId('album-add-from-library-btn').click()
    await expect(page.getByTestId('album-library-picker')).toBeVisible()
    await page.getByTestId('album-library-picker').getByRole('button', { name: /\+ Thêm vào sổ/i }).first().click()
    await expect(page.getByTestId('live-album-items-strip')).toContainText('2 ảnh', { timeout: 10_000 })

    // Capture restored OpenBookView screenshot
    await page.screenshot({ path: path.join(SHOT_DIR, 'after-album-openbook-desktop.png'), fullPage: false })

    // Return to /album shelf & capture restored ClothCover bookshelf screenshot
    await page.goto('/album')
    await expect(page.getByTestId('album-overview-view')).toContainText('Hành trình tháng 12')
    await expect(page.getByTestId('album-overview-view')).toContainText('Nhật ký mật')
    await page.screenshot({ path: path.join(SHOT_DIR, 'after-album-shelf-desktop.png'), fullPage: false })

    // Verify /album/gallery (Personal Media Library & Proof Photo Library)
    await page.getByTestId('album-nav-gallery').click()
    await expect(page.getByTestId('album-gallery-view')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId(`gallery-photo-${proofMediaId}`)).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId(`gallery-photo-${socialMediaId}`)).toBeVisible({ timeout: 10_000 })

    // Verify /album/timeline (Memories) & navigate to original Task
    await page.getByTestId('album-nav-timeline').click()
    await expect(page.getByTestId('album-timeline-view')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('album-timeline-view')).toContainText(questTitle)

    // 5. Owner Profile -> restored ClothCover Album tab + Moments tab + Saved Posts tab
    await page.goto('/profile')
    await page.getByTestId('profile-tab-album').click()
    await expect(page.getByTestId('profile-album-panel')).toContainText('Hành trình tháng 12', { timeout: 10_000 })

    await page.getByTestId('profile-tab-moments').click()
    await expect(page.getByTestId('live-owner-moments-hub')).toBeVisible({ timeout: 10_000 })
    await page.getByTestId('int01g-moment-pick-library-btn').click()
    await page.getByTestId(`int01g-moment-pick-${socialMediaId}`).click()
    const momentCaption = `Hoàng hôn sau buổi chạy ${suffix.slice(-4)}`
    await page.getByTestId('int01g-moment-caption-input').fill(momentCaption)
    await page.getByTestId('int01g-moment-submit').click()
    await expect(page.getByTestId('int01g-moments-notice')).toContainText('Moment', { timeout: 10_000 })

    await page.getByTestId('profile-tab-saved').click()
    await expect(page.getByText(bobPostCaption)).toBeVisible({ timeout: 10_000 })

    // 6. Second browser context: Bob sees Alice's Friends album & Moment, Private album stays hidden!
    const bobCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
    const bobPage = await bobCtx.newPage()
    try {
      await bobPage.goto('/login')
      await bobPage.locator('#login-email').fill(bob.email)
      await bobPage.locator('#login-password').fill(bob.password)
      await bobPage.getByTestId('login-submit-btn').click()
      await expect(bobPage).not.toHaveURL(/\/login/, { timeout: 15_000 })

      await bobPage.goto('/')
      await expect(bobPage.getByTestId('dashboard-moments-strip')).toContainText(momentCaption, { timeout: 10_000 })

      await bobPage.goto(`/profile/${idA}`)
      await expect(bobPage.getByTestId('live-friend-profile')).toBeVisible({ timeout: 10_000 })
      await bobPage.getByRole('tab', { name: /^Album$/i }).click()
      await expect(bobPage.getByTestId('friend-albums-grid')).toContainText('Hành trình tháng 12', { timeout: 10_000 })
      await expect(bobPage.getByTestId('friend-albums-grid')).not.toContainText('Nhật ký mật')
    } finally {
      await bobCtx.close()
    }
  })
})
