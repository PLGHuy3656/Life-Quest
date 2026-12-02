import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { test, expect } from '@playwright/test'
import { makeUniquePngBuffer } from './proofFixture'

const API = 'http://127.0.0.1:5175/api/v1'
const SHOT_DIR = path.resolve(process.cwd(), '../docs/integration/screenshots/merge04a_uat_r1')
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
    { encoding: 'utf8', timeout: 10_000 },
  )
}

test.describe('MERGE-04A-UAT-R1 Live E2E — Restored Shop, Chat Frames/Backgrounds, Wallet, Checkout, Wardrobe, Achievements & Heart Recovery', () => {
  test('Full restored Shop, Chat personalization, Wallet, Coin Checkout, Wooden Wardrobe, Achievements & Heart Recovery', async ({
    page,
  }) => {
    test.setTimeout(120_000)
    fs.mkdirSync(SHOT_DIR, { recursive: true })

    const suffix = `${Date.now()}_${Math.floor(Math.random() * 1000)}`
    const user = {
      username: `uatr1_${suffix}`,
      email: `uatr1_${suffix}@qa.example.com`,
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

    // 2. Complete 1 real HIGH Task with Proof so FIRST_TASK_COMPLETED unlocks naturally
    const qRes = await page.request.post(`${API}/quests`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { title: `Nhiệm vụ UAT-R1 ${suffix.slice(-4)}`, type: 'SIMPLE', priority: 1 },
    })
    const questId = (await qRes.json()).data.id as string
    const exRes = await page.request.post(`${API}/executions`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { questId },
    })
    const exId = (await exRes.json()).data.id as string
    await page.request.post(`${API}/executions/${exId}/start`, { headers: { Authorization: `Bearer ${token}` } })
    const png = makeUniquePngBuffer(`uatr1-proof-${suffix}`, 64, 64)
    await page.request.put(`${API}/media/executions/${exId}/proof`, {
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'image/png' },
      data: png,
    })
    expect(
      (
        await page.request.post(`${API}/executions/${exId}/complete`, {
          headers: { Authorization: `Bearer ${token}` },
          data: {},
        })
      ).status(),
    ).toBe(200)

    // Seed 500 Coin in isolated QA DB so user can buy Fox item (60), Chat Frame (100), Chat Background (120) via Checkout, and +1 Heart (100)
    runIsolatedSql('UPDATE "UserGamification" SET "coinBalance" = 500 WHERE "userId" = $1', [userId])

    // 3. Login in browser (Desktop 1440x900)
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/login')
    await page.locator('#login-email').fill(user.email)
    await page.locator('#login-password').fill(user.password)
    await page.getByTestId('login-submit-btn').click()
    await expect(page).not.toHaveURL(/\/login/, { timeout: 15_000 })

    // 4. Open restored Shop (/shop): verify 500 Coin, Fox Atelier, Heart Recovery
    await page.goto('/shop')
    await expect(page.getByTestId('experience-shop-page')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('shop-header-wallet-pill')).toContainText('500')
    await expect(page.getByTestId('shop-fox-tryon-dock')).toBeVisible()
    await expect(page.getByTestId('heart-recovery-panel')).toBeVisible()
    await expect(page.getByTestId('heart-recovery-balance')).toContainText('3 / 3')
    await page.screenshot({ path: path.join(SHOT_DIR, 'after-shop-hub-desktop.png'), fullPage: false })

    // Purchase sports_headband (60 Coin -> 440 Coin) via restored PurchaseStateModal
    await page.getByTestId('hub-fox-inspect-sports_headband').click()
    await expect(page.getByTestId('shop-purchase-modal')).toBeVisible()
    await page.getByTestId('live-purchase-confirm-btn').click()
    await expect(page.getByTestId('live-purchase-success')).toContainText('440', { timeout: 10_000 })
    await page.getByTestId('live-equip-btn').click()
    await expect(page.getByTestId('live-purchase-success')).toContainText('trang bị', { timeout: 10_000 })
    await page.getByRole('button', { name: 'Đóng', exact: true }).click()

    // 5. Open restored Messages category tab -> add Chat Frame (100) & Chat Background (120) to Coin Checkout cart!
    await page.getByTestId('shop-category-messages').click()
    await expect(page.getByTestId('shop-panel-messages')).toBeVisible()
    await expect(page.getByTestId('shop-message-item-p2-chat-bg-meadow')).toBeVisible()
    await expect(page.getByTestId('shop-message-item-p2-chat-bubble-teal')).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, 'after-shop-messages-chat-items-desktop.png'), fullPage: false })

    await page.getByTestId('shop-message-action-p2-chat-bg-meadow').click()
    await page.getByTestId('live-toggle-cart-btn').click()
    await page.getByRole('button', { name: 'Đóng', exact: true }).click()

    await page.getByTestId('shop-message-action-p2-chat-bubble-teal').click()
    await page.getByTestId('live-toggle-cart-btn').click()
    await page.getByRole('button', { name: 'Đóng', exact: true }).click()

    // 6. Open restored Checkout / Payment page (/shop/topup): verify Coin Checkout + truthful disabled VND top-up
    await page.getByTestId('shop-header-checkout-link').click()
    await expect(page.getByTestId('shop-topup-page')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('shop-coin-checkout-section')).toBeVisible()
    await expect(page.getByTestId('coin-checkout-total')).toContainText('230')
    await expect(page.getByTestId('topup-confirm-disabled-btn')).toBeDisabled()
    await page.screenshot({ path: path.join(SHOT_DIR, 'after-shop-checkout-desktop.png'), fullPage: false })

    await page.getByTestId('coin-checkout-confirm-btn').click()
    await expect(page.getByTestId('coin-checkout-success')).toContainText('210', { timeout: 10_000 })

    // 7. Open restored Coin Wallet (/shop/wallet): verify real PostgreSQL ledger transactions
    await page.goto('/shop/wallet')
    await expect(page.getByTestId('shop-wallet-view')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('wallet-tx-list')).toContainText('-60 Xu')
    await expect(page.getByTestId('wallet-tx-list')).toContainText('-230 Xu')
    await page.screenshot({ path: path.join(SHOT_DIR, 'after-shop-wallet-desktop.png'), fullPage: false })

    // 8. Open restored Wooden Wardrobe (/wardrobe): verify Wooden Closet + Personalize tab (Chat Frame & Background)
    await page.goto('/wardrobe')
    await expect(page.getByTestId('wooden-closet-cabinet')).toBeVisible({ timeout: 10_000 })
    await page.screenshot({ path: path.join(SHOT_DIR, 'after-wardrobe-wooden-closet-desktop.png'), fullPage: false })

    await page.getByTestId('closet-tab-personalize').click()
    await expect(page.getByTestId('closet-personalize-panel')).toBeVisible()
    await page.getByTestId('personalize-toggle-p2-chat-bg-meadow').click()
    await expect(page.getByTestId('personalize-item-p2-chat-bg-meadow')).toContainText('Đang dùng', { timeout: 10_000 })
    await page.getByTestId('personalize-toggle-p2-chat-bubble-teal').click()
    await expect(page.getByTestId('personalize-item-p2-chat-bubble-teal')).toContainText('Đang dùng', { timeout: 10_000 })

    // 9. Verify PRESERVED MERGE-04A Achievements design on Personal Profile (/profile)
    await page.goto('/profile')
    await page.getByTestId('profile-tab-badges').click()
    await expect(page.getByTestId('live-achievements-panel')).toBeVisible({ timeout: 10_000 })
    await expect(page.getByTestId('live-achievement-FIRST_TASK_COMPLETED')).toHaveAttribute('data-unlocked', 'true')
    await expect(page.getByTestId('live-achievement-FOX_STYLIST_1')).toHaveAttribute('data-unlocked', 'true')
    await page.screenshot({ path: path.join(SHOT_DIR, 'after-profile-achievements-preserved-desktop.png'), fullPage: false })

    // 10. Heart Recovery (1/3 -> buy +1 Heart with 100 Coin -> 2/3, 110 Coin left) + narrow 900x760 screenshot
    runIsolatedSql(
      'UPDATE "HeartAccount" SET balance = 1, "consecutiveSuccessDays" = 2, "naturalRecoveryAnchorAt" = NOW() WHERE "userId" = $1',
      [userId],
    )
    await page.goto('/shop')
    await expect(page.getByTestId('heart-recovery-balance')).toContainText('1 / 3', { timeout: 10_000 })
    await page.getByTestId('heart-coin-buy-btn').click()
    await expect(page.getByTestId('heart-recovery-notice')).toContainText('+1 Trái tim', { timeout: 10_000 })
    await expect(page.getByTestId('heart-recovery-balance')).toContainText('2 / 3')

    await page.setViewportSize({ width: 900, height: 760 })
    await page.screenshot({ path: path.join(SHOT_DIR, 'after-shop-narrow.png'), fullPage: false })
  })
})
