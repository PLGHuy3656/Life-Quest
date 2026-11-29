import { expect, test } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const SHOT_DIR = path.resolve(process.cwd(), '../docs/frontend/screenshots/fe17c_notifications')
fs.mkdirSync(SHOT_DIR, { recursive: true })

async function assertNoHorizontalOverflow(page: import('@playwright/test').Page) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth - document.documentElement.clientWidth
  })
  expect(overflow).toBeLessThanOrEqual(2)
}

test.describe('FE-17C Notifications Center E2E + Responsive Matrix', () => {
  test('Desktop 1440x900: Guest Isolation, Bell Dropdown, /notifications Center, Filters, Friends Sync, Edge Dialogs', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })

    // 1. Strict guest isolation on /notifications
    await page.goto('/notifications')
    await expect(page.getByTestId('notifications-guest-guard')).toBeVisible()
    await expect(page.getByTestId('header-notifications-badge')).toHaveCount(0)
    await assertNoHorizontalOverflow(page)
    await page.screenshot({ path: path.join(SHOT_DIR, '01-notifications-guest-1440x900.png') })

    // 2. Enable DEMO preview & inspect full Notifications Center
    await page.getByTestId('notifications-enable-demo-btn').click()
    await expect(page.getByTestId('notifications-group-today')).toBeVisible()
    const desktopBadge = page
      .getByTestId('header-notifications-bell-btn')
      .getByTestId('header-notifications-badge')
    await expect(desktopBadge).toHaveText('6')
    await assertNoHorizontalOverflow(page)
    await page.screenshot({ path: path.join(SHOT_DIR, '02-notifications-center-1440x900.png') })

    // 3. Bell Dropdown open/close
    await page.getByTestId('header-notifications-bell-btn').click()
    await expect(page.getByTestId('header-notifications-dropdown')).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, '03-notifications-dropdown-1440x900.png') })
    await page.keyboard.press('Escape')
    await expect(page.getByTestId('header-notifications-dropdown')).toHaveCount(0)

    // 4. Accept Friend Request inside Notification -> syncs with FE-16 Friends Hub
    await page.getByTestId('notif-accept-friend-thu-ha').click()
    await expect(page.getByTestId('notif-accepted-state-thu-ha')).toBeVisible()
    await expect(desktopBadge).toHaveText('5')

    // 5. Legacy Duo invite deep link safely redirects to Habits (ChallengeDetailPage removed in FE-18K/L)
    await page.getByTestId('notif-open-notif-duo-invite').click()
    await expect(page.getByTestId('work-habits-page')).toBeVisible()
    await page.goto('/notifications?preview=demo')
    await expect(page.getByTestId('notifications-center-page')).toBeVisible()

    // 6. Load more + MISSING_DELETED & PERMISSION_REVOKED dialogs
    await page.getByTestId('notifications-load-more-btn').click()
    await page.getByTestId('notif-open-notif-edge-deleted-task').click()
    await expect(page.getByTestId('notif-missing-deleted-dialog')).toBeVisible()
    await page.keyboard.press('Escape')

    await page.getByTestId('notif-open-notif-edge-revoked-moment').click()
    await expect(page.getByTestId('notif-permission-revoked-dialog')).toBeVisible()
    await page.keyboard.press('Escape')

    // 7. Category filter & Mark all read
    await page.getByTestId('notifications-cat-friends').click()
    await expect(page.getByTestId('notif-card-notif-friend-req-thuha')).toBeVisible()
    await page.getByTestId('notifications-cat-all').click()
    await page.getByTestId('notifications-mark-all-read-btn').click()
    await expect(page.getByTestId('header-notifications-badge')).toHaveCount(0)
  })

  test('Responsive Matrix: 1280x800, 1024x768, 834x1112, 390x844, 375x812 (zero overflow + mobile bottom sheet)', async ({
    page,
  }) => {
    const viewports = [
      { width: 1280, height: 800, file: '05-notifications-1280x800.png' },
      { width: 1024, height: 768, file: '06-notifications-1024x768.png' },
      { width: 834, height: 1112, file: '07-notifications-834x1112.png' },
      { width: 390, height: 844, file: '08-notifications-390x844.png' },
      { width: 375, height: 812, file: '09-notifications-375x812.png' },
    ]

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await page.goto('/notifications?preview=demo')
      await expect(page.getByTestId('notifications-center-page')).toBeVisible()
      await expect(page.getByTestId('notifications-group-today')).toBeVisible()
      await assertNoHorizontalOverflow(page)
      await page.screenshot({ path: path.join(SHOT_DIR, vp.file) })
    }

    // Verify Mobile Bottom Sheet at 375x812
    await page.getByTestId('notif-more-btn-notif-streak-risk').click()
    await expect(page.getByTestId('notif-mobile-action-sheet')).toBeVisible()
    await assertNoHorizontalOverflow(page)
    await page.screenshot({ path: path.join(SHOT_DIR, '10-notifications-mobile-sheet-375x812.png') })
  })
})
