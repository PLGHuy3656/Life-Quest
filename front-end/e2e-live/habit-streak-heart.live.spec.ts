import { expect, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { liveApiBase, liveTest as test } from './isolation'
import { makeUniquePngBuffer } from './proofFixture'

const SCREENSHOT_DIR = path.resolve('..', 'docs', 'integration', 'screenshots', 'int01d')
mkdirSync(SCREENSHOT_DIR, { recursive: true })

async function registerAndLogin(page: Page, prefix: string) {
  const unique = `${prefix}_${String(Date.now()).slice(-7)}_${Math.floor(Math.random() * 999)}`
  const email = `${unique}@example.com`
  const password = 'HabitHeartLive123!'

  const regRes = await fetch(`${liveApiBase()}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: unique, email, password })
  })
  expect(regRes.status).toBe(201)

  const loginRes = await fetch(`${liveApiBase()}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  })
  expect(loginRes.status).toBe(200)
  const loginJson = (await loginRes.json()) as { data: { accessToken: string } }

  await page.goto('/login')
  await page.locator('#login-email').fill(email)
  await page.locator('#login-password').fill(password)
  await page.getByTestId('login-submit-btn').click()
  await expect(page).toHaveURL(/\/work\/tasks/, { timeout: 20_000 })

  return { token: loginJson.data.accessToken, email, username: unique }
}

test.describe('INT-01D Live Habit Streak, Date Proof Detail, Calendar Proof Card & Live Heart', () => {
  test('per-habit streak, weekly denominator, date proof gallery, calendar thumbnail card & live heart balance', async ({ page }) => {
    const user = await registerAndLogin(page, 'd1ui')

    // 1. Live Heart balance renders from authoritative GET /gamification/me on Dashboard
    await page.goto('/')
    await expect(page.getByTestId('player-stats-rail')).toHaveAttribute('data-source', 'LIVE')
    await expect(page.getByTestId('player-stat-hearts')).toHaveText('3')
    await page.getByTestId('player-stat-hearts').hover()
    await expect(page.getByTestId('player-stat-tooltip-hearts')).toContainText('2 ngày liên tiếp')

    // 2. Create a Mon/Wed/Fri Habit (3/week) and a Daily Habit (7/week)
    const createHabit = async (title: string, recurrenceRule: Record<string, unknown>) => {
      const qRes = await fetch(`${liveApiBase()}/quests`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
        body: JSON.stringify({ title, proofRequirement: 'REQUIRED' })
      })
      expect(qRes.status).toBe(201)
      const q = ((await qRes.json()) as { data: { id: string } }).data
      const sRes = await fetch(`${liveApiBase()}/quests/${q.id}/schedules`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
        body: JSON.stringify({
          scheduleType: 'RECURRING',
          timezone: 'Asia/Ho_Chi_Minh',
          startAt: new Date(Date.now() - 7 * 86_400_000).toISOString(),
          recurrenceRule
        })
      })
      expect(sRes.status).toBe(201)
    }

    await createHabit('Tập Gym T2-T4-T6', { frequency: 'WEEKLY', interval: 1, daysOfWeek: [1, 3, 5] })
    await createHabit('Uống nước mỗi ngày', { frequency: 'DAILY', interval: 1 })

    await page.goto('/work/habits')

    // Verify Mon/Wed/Fri Habit shows 0 / 0 streaks and 0/3 (NOT 0/7!)
    await page.getByRole('button', { name: 'Tập Gym T2-T4-T6', exact: true }).click()
    await expect(page.getByTestId('habit-current-streak')).toHaveText('0')
    await expect(page.getByTestId('habit-best-streak')).toHaveText('0')
    await expect(page.getByTestId('habit-week-stat')).toHaveText('0/3')
    await expect(page.getByTestId('habit-heatmap-grid').getByRole('gridcell')).toHaveCount(28)

    // Click an unscheduled cell -> shows honest unscheduled detail
    const unscheduledCell = page.getByTestId('habit-heatmap-grid').locator('[data-state="unscheduled"]').first()
    await unscheduledCell.click()
    await expect(page.getByTestId('habit-date-detail-card')).toContainText('Không có lịch')
    await page.getByTestId('habit-modal-close').click()

    // 3. Open Daily Habit -> check-in with valid photo -> streak becomes 1/1, clicking today's completed cell shows stored proof!
    await page.getByRole('button', { name: 'Uống nước mỗi ngày', exact: true }).click()
    await expect(page.getByTestId('habit-week-stat')).toHaveText('0/7')
    const photo = makeUniquePngBuffer('int01d-habit-checkin-photo', 120, 90)
    await page.getByTestId('proof-photo-input').setInputFiles({
      name: 'water-proof.png',
      mimeType: 'image/png',
      buffer: photo
    })
    await page.getByTestId('proof-photo-submit').click()
    await expect(page.getByTestId('habit-detail-modal')).toBeHidden({ timeout: 15_000 })

    // Reload and reopen Daily Habit -> verify 1/1 streak, 1/7 week, and stored proof on date click
    await page.reload()
    await page.getByRole('button', { name: 'Uống nước mỗi ngày', exact: true }).click()
    await expect(page.getByTestId('habit-current-streak')).toHaveText('1')
    await expect(page.getByTestId('habit-best-streak')).toHaveText('1')
    await expect(page.getByTestId('habit-week-stat')).toHaveText('1/7')

    const completedCell = page.getByTestId('habit-heatmap-grid').locator('[data-state="done"]').last()
    await completedCell.click()
    const detailCard = page.getByTestId('habit-date-detail-card')
    await expect(detailCard).toContainText('Đã hoàn thành')
    await expect(detailCard.locator('img')).toBeVisible()
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-habit-streak-and-date-proof.png'), fullPage: false })
    await page.getByTestId('habit-modal-close').click()

    // 4. Journey Calendar Day View -> verify CalendarDayProofs thumbnail card with Habit badge
    await page.goto('/calendar')
    await page.getByRole('button', { name: 'Ngày', exact: true }).click()
    const calendarProofs = page.getByTestId('calendar-day-proofs')
    await expect(calendarProofs).toBeVisible()
    await expect(calendarProofs).toContainText('Thói quen')
    await expect(calendarProofs).toContainText('Uống nước mỗi ngày')
    await expect(calendarProofs.getByRole('img', { name: 'Ảnh minh chứng đã lưu' })).toBeVisible()
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-calendar-day-proof-card.png'), fullPage: false })
  })
})
