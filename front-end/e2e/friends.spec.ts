import { expect, test } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const SHOT_DIR = path.resolve(process.cwd(), '../docs/frontend/screenshots/fe16c_friends')
fs.mkdirSync(SHOT_DIR, { recursive: true })

async function assertNoHorizontalOverflow(page: import('@playwright/test').Page) {
  const overflow = await page.evaluate(() => {
    return document.documentElement.scrollWidth - document.documentElement.clientWidth
  })
  expect(overflow).toBeLessThanOrEqual(2)
}

test.describe('FE-16C Friends & Friend Requests E2E + Responsive Matrix', () => {
  test('Desktop 1440x900: Friends Hub, Search, Requests, Suggestions, Block/Unblock, Profile & Messenger cross-navigation', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/friends')

    await expect(page.getByTestId('friends-hub-page')).toHaveAttribute('data-mode', 'friends')
    await expect(page.getByTestId('friends-preview-pill')).toBeVisible()
    await expect(page.getByTestId('friend-card-gia-huy')).toBeVisible()
    await assertNoHorizontalOverflow(page)
    await page.screenshot({ path: path.join(SHOT_DIR, '01-friends-list-1440x900.png') })

    // Inline People Search (/friends?q=...) + Blocked User Hidden Check
    await page.getByTestId('friends-search-input').fill('An Nguyễn')
    await expect(page.getByTestId('friends-search-empty')).toBeVisible()
    await page.getByTestId('friends-search-clear-btn').click()

    await page.getByTestId('friends-search-input').fill('Minh Khôi')
    await expect(page.getByTestId('search-person-card-minh-khoi')).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, '02-friends-search-1440x900.png') })
    await page.getByTestId('search-send-req-minh-khoi').click()
    await expect(page.getByTestId('search-person-card-minh-khoi')).toHaveAttribute(
      'data-relation',
      'PENDING_OUT'
    )
    await page.getByTestId('friends-search-clear-btn').click()

    // Requests Inbox (/friends/requests) — Incoming + Outgoing
    await page.getByTestId('friends-tab-requests').click()
    await expect(page).toHaveURL(/\/friends\/requests/)
    await expect(page.getByTestId('incoming-request-card-thu-ha')).toBeVisible()
    await assertNoHorizontalOverflow(page)
    await page.screenshot({ path: path.join(SHOT_DIR, '03-friends-requests-1440x900.png') })

    await page.getByTestId('accept-request-btn-thu-ha').click()
    await expect(page.getByTestId('incoming-request-card-thu-ha')).toHaveCount(0)

    await page.getByTestId('requests-subtab-outgoing').click()
    await expect(page.getByTestId('outgoing-request-card-lan-chi')).toBeVisible()
    await page.getByTestId('cancel-request-btn-lan-chi').click()
    await expect(page.getByTestId('outgoing-request-card-lan-chi')).toHaveCount(0)

    // Suggestions (/friends/suggestions)
    await page.getByTestId('friends-tab-suggestions').click()
    await expect(page).toHaveURL(/\/friends\/suggestions/)
    await expect(page.getByTestId('suggestion-card-hoang-tung')).toBeVisible()
    await assertNoHorizontalOverflow(page)
    await page.screenshot({ path: path.join(SHOT_DIR, '04-friends-suggestions-1440x900.png') })

    // Block + Blocked Users Dialog + Unblock
    await page.getByTestId('friends-tab-list').click()
    await page.getByTestId('friend-menu-btn-gia-huy').click()
    await page.getByTestId('friend-block-btn-gia-huy').click()
    await expect(page.getByTestId('friends-block-confirm-dialog')).toBeVisible()
    await page.getByTestId('confirm-block-btn').click()
    await expect(page.getByTestId('friend-card-gia-huy')).toHaveCount(0)

    await page.getByTestId('friends-open-blocked-btn').click()
    await expect(page.getByTestId('blocked-user-row-gia-huy')).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, '05-friends-blocked-dialog-1440x900.png') })
    await page.getByTestId('unblock-btn-gia-huy').click()
    await expect(page.getByTestId('blocked-user-row-gia-huy')).toHaveCount(0)
    await page.keyboard.press('Escape')

    // Own Profile -> Friends Hub navigation
    await page.goto('/profile')
    await expect(page.getByTestId('profile-friends-link')).toBeVisible()
    await page.getByTestId('profile-friends-link').click()
    await expect(page).toHaveURL(/\/friends$/)

    // Messenger -> Selected Peer Profile navigation (not /profile!)
    await page.goto('/messages?conv=conv-gia-bao')
    await page.getByTestId('messenger-toggle-details-btn').click()
    await expect(page.getByTestId('messenger-details-panel')).toBeVisible()
    await page.getByTestId('messenger-profile-shortcut-btn').click()
    await expect(page).toHaveURL(/\/profile\/gia-bao/)
  })

  test('Responsive Matrix: 1280x800, 1024x768, 834x1112, 390x844, 375x812 (zero overflow + mobile bottom sheet)', async ({
    page,
  }) => {
    const viewports = [
      { width: 1280, height: 800, file: '06-friends-1280x800.png' },
      { width: 1024, height: 768, file: '07-friends-1024x768.png' },
      { width: 834, height: 1112, file: '08-friends-834x1112.png' },
      { width: 390, height: 844, file: '09-friends-390x844.png' },
      { width: 375, height: 812, file: '10-friends-375x812.png' },
    ]

    for (const vp of viewports) {
      await page.setViewportSize({ width: vp.width, height: vp.height })
      await page.goto('/friends')
      await expect(page.getByTestId('friends-hub-page')).toBeVisible()
      await assertNoHorizontalOverflow(page)
      await page.screenshot({ path: path.join(SHOT_DIR, vp.file) })
    }

    // Verify Mobile Bottom Sheet at 375x812
    await page.getByTestId('friend-menu-btn-gia-huy').click()
    await expect(page.getByTestId('friends-mobile-action-sheet')).toBeVisible()
    await assertNoHorizontalOverflow(page)
    await page.screenshot({ path: path.join(SHOT_DIR, '11-friends-mobile-sheet-375x812.png') })
  })
})
