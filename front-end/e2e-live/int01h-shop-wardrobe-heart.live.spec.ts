import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { test, expect } from '@playwright/test'
import { makeUniquePngBuffer } from './proofFixture'

const API = 'http://127.0.0.1:5175/api/v1'
const SHOT_DIR = path.resolve(process.cwd(), '../docs/integration/screenshots/merge04a')
const ISOLATION_HELPER = new URL('../../backend/tests/support/liveIsolation.mjs', import.meta.url).href

function runIsolatedSql(sql: string, params: string[]) {
  execFileSync(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      'const { openVerifiedTestDatabase } = await import(process.argv[1]); const db = await openVerifiedTestDatabase(); try { await db.query(process.argv[2], JSON.parse(process.argv[3])); } finally { await db.end(); }',
      ISOLATION_HELPER,
      sql,
      JSON.stringify(params),
    ],
    { encoding: 'utf8', timeout: 10_000 }
  )
}

test.describe('INT-01H + INT-01H.1 Live E2E — Shop, Wardrobe, Achievements & Heart Recovery', () => {
  test('Shop purchase, Wardrobe equip persistence, Profile achievements & Coin/Discipline/Natural Heart Recovery', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    fs.mkdirSync(SHOT_DIR, { recursive: true })

    const suffix = `${Date.now()}_${Math.floor(Math.random() * 1000)}`
    const user = {
      username: `m04a_${suffix}`,
      email: `m04a_${suffix}@qa.example.com`,
      password: 'Password123!',
    }

    // 1. Register & login synthetic account
    expect((await page.request.post(`${API}/auth/register`, { data: user })).status()).toBe(201)
    const loginData = (
      await (
        await page.request.post(`${API}/auth/login`, {
          data: { email: user.email, password: user.password },
        })
      ).json()
    ).data
    const token = loginData.accessToken as string
    const userId = loginData.user.id as string

    // 2. Complete 1 real HIGH Task with Proof (+30 XP / +15 Coin) so FIRST_TASK_COMPLETED unlocks naturally
    const qRes = await page.request.post(`${API}/quests`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { title: `Nhiệm vụ mở Shop ${suffix.slice(-4)}`, type: 'SIMPLE', priority: 1 },
    })
    const questId = (await qRes.json()).data.id as string
    const exRes = await page.request.post(`${API}/executions`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { questId },
    })
    const exId = (await exRes.json()).data.id as string
    await page.request.post(`${API}/executions/${exId}/start`, { headers: { Authorization: `Bearer ${token}` } })
    const png = makeUniquePngBuffer(`m04a-proof-${suffix}`, 64, 64)
    await page.request.put(`${API}/media/executions/${exId}/proof`, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'image/png' },
      data: png,
    })
    expect(
      (await page.request.post(`${API}/executions/${exId}/complete`, { headers: { Authorization: `Bearer ${token}` }, data: {} })).status()
    ).toBe(200)

    // Top up Coin balance to 200 in isolated QA DB so user can buy a 60-Coin cosmetic + 100-Coin Heart
    runIsolatedSql('UPDATE "UserGamification" SET "coinBalance" = 200 WHERE "userId" = $1', [userId])

    // 3. Login in browser (Desktop 1440x900)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/login')
    await page.locator('#login-email').fill(user.email)
    await page.locator('#login-password').fill(user.password)
    await page.getByTestId('login-submit-btn').click()
    await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 })

    // 4. Open Shop (/shop): verify 200 Coin balance, real catalog, and Full Heart prevents Coin recovery
    await page.goto('/shop')
    await expect(page.getByTestId('live-shop-hub')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('live-shop-coin-balance')).toContainText('200')
    await expect(page.getByTestId('heart-recovery-panel')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('heart-recovery-balance')).toContainText('3 / 3')
    await expect(page.getByTestId('heart-coin-buy-btn')).toBeDisabled()
    await expect(page.getByTestId('heart-coin-ineligible-msg')).toContainText('đầy')

    // Purchase sports_headband (60 Coin -> 140 Coin remaining)
    await page.getByTestId('live-shop-buy-sports_headband').click()
    await expect(page.getByTestId('live-shop-confirm-modal')).toBeVisible()
    await page.getByTestId('live-shop-confirm-buy-btn').click()
    await expect(page.getByTestId('live-shop-notice')).toContainText('Băng đô Thể thao', { timeout: 10_000 })
    await expect(page.getByTestId('live-shop-coin-balance')).toContainText('140')
    await page.screenshot({ path: path.join(SHOT_DIR, '01-shop-catalog-and-heart-desktop.png'), fullPage: false })

    // Verify Coin History tab shows real COSMETIC_PURCHASE
    await page.getByTestId('live-shop-tab-history').click()
    await expect(page.getByTestId('live-shop-history-list')).toContainText('COSMETIC_PURCHASE')
    await expect(page.getByTestId('live-shop-history-list')).toContainText('-60 Xu')

    // 5. Open Wardrobe (/wardrobe), equip sports_headband, reload & verify persistence
    await page.goto('/wardrobe')
    await expect(page.getByTestId('live-wardrobe-hub')).toBeVisible({ timeout: 10_000 })
    await page.getByTestId('live-wardrobe-equip-sports_headband').click()
    await expect(page.getByTestId('live-wardrobe-notice')).toContainText('Băng đô Thể thao', { timeout: 10_000 })
    await expect(page.getByTestId('live-wardrobe-slot-HEAD')).toContainText('Băng đô Thể thao')

    await page.reload()
    await expect(page.getByTestId('live-wardrobe-slot-HEAD')).toContainText('Băng đô Thể thao', { timeout: 10_000 })
    await page.screenshot({ path: path.join(SHOT_DIR, '02-wardrobe-equipped-desktop.png'), fullPage: false })

    // 6. Open Personal Profile (/profile) -> verify equipped cosmetic + real Achievements tab
    await page.goto('/profile')
    await page.getByTestId('profile-tab-badges').click()
    await expect(page.getByTestId('live-achievements-panel')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('live-achievement-FIRST_TASK_COMPLETED')).toHaveAttribute('data-unlocked', 'true')
    await expect(page.getByTestId('live-achievement-FOX_STYLIST_1')).toHaveAttribute('data-unlocked', 'true')
    await expect(page.getByTestId('live-achievement-QUEST_VOYAGER_1')).toHaveAttribute('data-unlocked', 'false')
    await page.screenshot({ path: path.join(SHOT_DIR, '03-profile-achievements-desktop.png'), fullPage: false })

    // 7. Set Heart to 1/3 with recent anchor in isolated QA DB -> open Shop, see discipline progress & natural countdown, buy +1 Heart with 100 Coin
    runIsolatedSql(
      'UPDATE "HeartAccount" SET balance = 1, "consecutiveSuccessDays" = 2, "naturalRecoveryAnchorAt" = NOW() WHERE "userId" = $1',
      [userId]
    )

    await page.goto('/shop')
    await expect(page.getByTestId('heart-recovery-balance')).toContainText('1 / 3', { timeout: 10_000 })
    await expect(page.getByTestId('heart-discipline-card')).toContainText('2 / 3')
    await expect(page.getByTestId('heart-natural-countdown')).toContainText('giờ')
    await expect(page.getByTestId('heart-coin-buy-btn')).toBeEnabled()

    await page.getByTestId('heart-coin-buy-btn').click()
    await expect(page.getByTestId('heart-recovery-notice')).toContainText('+1 Trái tim', { timeout: 10_000 })
    await expect(page.getByTestId('heart-recovery-balance')).toContainText('2 / 3')
    await expect(page.getByTestId('heart-coin-buy-btn')).toBeDisabled()
    await expect(page.getByTestId('heart-coin-ineligible-msg')).toContainText('tối đa 1 lượt/ngày')

    // Narrow viewport (900x760) screenshot of Shop + Heart Recovery
    await page.setViewportSize({ width: 900, height: 760 })
    await page.screenshot({ path: path.join(SHOT_DIR, '04-shop-heart-recovery-narrow.png'), fullPage: false })
  })
})
