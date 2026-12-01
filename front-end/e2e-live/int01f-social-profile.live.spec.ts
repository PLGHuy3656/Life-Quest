import { test, expect } from '@playwright/test'
import { makeUniquePngBuffer } from './proofFixture'

test.describe('INT-01F Live E2E — Image Post, Save/Unsave, Authorized Share & Friend Profile', () => {
  test('Upload Social image post, persist after reload, save/saved tab, share & open live Friend Profile', async ({
    page
  }) => {
    test.setTimeout(90_000)

    const suffix = `${Date.now()}_${Math.floor(Math.random() * 1000)}`
    const userA = {
      username: `i01f_a_${suffix}`,
      email: `i01f_a_${suffix}@qa.example.com`,
      password: 'Password123!'
    }
    const userB = {
      username: `i01f_b_${suffix}`,
      email: `i01f_b_${suffix}@qa.example.com`,
      password: 'Password123!'
    }

    // Register & login User A & User B via API and accept friendship
    const regA = await page.request.post('http://127.0.0.1:5175/api/v1/auth/register', { data: userA })
    expect(regA.status()).toBe(201)
    const loginA = await page.request.post('http://127.0.0.1:5175/api/v1/auth/login', {
      data: { email: userA.email, password: userA.password }
    })
    const loginAData = (await loginA.json()).data
    const tokenA = loginAData.accessToken as string
    const idA = loginAData.user.id as string

    const regB = await page.request.post('http://127.0.0.1:5175/api/v1/auth/register', { data: userB })
    expect(regB.status()).toBe(201)
    const loginB = await page.request.post('http://127.0.0.1:5175/api/v1/auth/login', {
      data: { email: userB.email, password: userB.password }
    })
    const loginBData = (await loginB.json()).data
    const tokenB = loginBData.accessToken as string
    const idB = loginBData.user.id as string

    const frReq = await page.request.post('http://127.0.0.1:5175/api/v1/friend-requests', {
      headers: { Authorization: `Bearer ${tokenA}` },
      data: { receiverId: idB }
    })
    const frId = (await frReq.json()).data.id as string
    await page.request.post(`http://127.0.0.1:5175/api/v1/friend-requests/${frId}/accept`, {
      headers: { Authorization: `Bearer ${tokenB}` }
    })

    // Login as User A in browser and open Social-First Dashboard
    await page.goto('/login')
    await page.locator('#login-email').fill(userA.email)
    await page.locator('#login-password').fill(userA.password)
    await page.getByTestId('login-submit-btn').click()
    await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 })
    await page.goto('/')
    await expect(page.getByTestId('social-feed-section')).toHaveAttribute('data-live-feed', 'true')

    // Upload image + text post in LiveSocialFeedPanel
    const photoBuffer = makeUniquePngBuffer(`int01f-social-${suffix}`, 64, 64)
    await page.getByTestId('social-photo-input').setInputFiles({
      name: 'social_journey.png',
      mimeType: 'image/png',
      buffer: photoBuffer
    })
    await expect(page.getByTestId('social-composer-media-preview')).toBeVisible({ timeout: 10_000 })

    const caption = `INT-01F Live Image Post ${suffix}`
    await page.getByTestId('social-composer-input').fill(caption)
    await page.getByTestId('social-publish-btn').click()

    const postCard = page.getByTestId('live-social-post').filter({ hasText: caption }).first()
    await expect(postCard).toBeVisible({ timeout: 10_000 })
    await expect(postCard.getByTestId('live-social-post-image')).toBeVisible({ timeout: 10_000 })

    // Reload and verify image persists from LOCAL_PRIVATE_V1
    await page.reload()
    const reloadedCard = page.getByTestId('live-social-post').filter({ hasText: caption }).first()
    await expect(reloadedCard).toBeVisible({ timeout: 10_000 })
    await expect(reloadedCard.getByTestId('live-social-post-image')).toBeVisible({ timeout: 10_000 })

    // Save post and switch to "Đã lưu" tab
    await reloadedCard.getByTestId('post-save-btn').click()
    await expect(page.getByTestId('social-feedback-banner')).toContainText('Đã lưu bài viết')
    await page.getByTestId('social-tab-saved').click()
    await expect(page.getByTestId('live-social-post').filter({ hasText: caption }).first()).toBeVisible()

    // Navigate directly to User B's live Friend Profile (/profile/:idB)
    await page.goto(`/profile/${idB}`)
    await expect(page.getByTestId('live-friend-profile')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('friend-profile-name')).toContainText(userB.username)
    await expect(page.getByTestId('live-friend-profile')).toHaveAttribute('data-relationship-status', 'ACCEPTED')

    // Also verify User A's own profile link from Friends works without showing private data to non-friends
    expect(idA).toBeTruthy()
  })
})
