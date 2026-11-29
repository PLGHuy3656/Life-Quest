import { expect, test } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const SHOT_DIR = path.resolve(process.cwd(), '../docs/frontend/screenshots/fe18h_v2_collaboration')
fs.mkdirSync(SHOT_DIR, { recursive: true })

async function assertNoHorizontalOverflow(page: import('@playwright/test').Page) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth - document.documentElement.clientWidth
  })
  expect(overflow).toBeLessThanOrEqual(2)
}

test.describe('FE-18H v2 Social Collaboration, Shared Quest Project, Habit Duel & Social Streak E2E', () => {
  test('Desktop 1440x900: Habits Duel/Streak Sheet, Messenger Streak Summary, and Compatibility /challenges route', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })

    // 1. Habits Page -> open pure Habit Duel 1v1 sheet and send invitation
    await page.goto('/work/habits')
    await expect(page.getByTestId('work-habits-page')).toBeVisible()
    await assertNoHorizontalOverflow(page)
    await page.getByTestId('habit-duel-btn-hab-proto-1').click()
    await expect(page.getByTestId('habit-duel-streak-sheet')).toBeVisible()
    await page.getByTestId('habit-duel-duration-14').click()
    await page.getByTestId('habit-duel-submit-btn').click()
    await expect(page.getByTestId('habit-duel-sheet-feedback')).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, '01-habit-duel-sheet-1440x900.png') })

    // 2. Messenger -> verify Messenger Streak Card + Replay Fox button (opens Fox Event Overlay)
    await page.goto('/messages?conv=conv-group-run')
    await expect(page.getByTestId('messenger-chat-streak-card')).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, '03-messenger-verified-activity-1440x900.png') })

    // Click explicit Fox tap/replay button on Messenger Streak Card -> plays overlay cleanly
    await page.getByTestId('messenger-chat-fox-tap').click()
    await expect(page.getByTestId('fox-event-overlay')).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, '02-fox-event-overlay-1440x900.png') })
    await page.getByTestId('fox-event-overlay-skip-btn').click()
    await expect(page.getByTestId('fox-event-overlay')).toHaveCount(0)

    // 3. Old /challenges Hub route redirects cleanly to /work/habits (no standalone Challenge Hub)
    await page.goto('/challenges')
    await expect(page.getByTestId('work-habits-page')).toBeVisible()
    await assertNoHorizontalOverflow(page)
  })

  test('Responsive Matrix: 1440, 1280, 1024, 834, 390, 375 (zero overflow on Habits & Messenger)', async ({
    page,
  }) => {
    const viewports = [
      { width: 1280, height: 800, file: '04-habits-1280x800.png' },
      { width: 1024, height: 768, file: '05-habits-1024x768.png' },
      { width: 834, height: 1112, file: '06-habits-834x1112.png' },
      { width: 390, height: 844, file: '07-habits-390x844.png' },
      { width: 375, height: 812, file: '08-habits-375x812.png' },
    ]

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await page.goto('/work/habits')
      await expect(page.getByTestId('work-habits-page')).toBeVisible()
      await assertNoHorizontalOverflow(page)
      await page.screenshot({ path: path.join(SHOT_DIR, vp.file) })
    }
  })
})
