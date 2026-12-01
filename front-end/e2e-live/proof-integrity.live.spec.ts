import { expect, type Page } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { liveApiBase, liveTest as test } from './isolation'
import { makeUniquePngBuffer } from './proofFixture'

const SCREENSHOT_DIR = path.resolve('..', 'docs', 'integration', 'screenshots', 'int01c1')
mkdirSync(SCREENSHOT_DIR, { recursive: true })

async function registerAndLogin(page: Page, prefix: string) {
  const unique = `${prefix}_${String(Date.now()).slice(-7)}_${Math.floor(Math.random() * 999)}`
  const email = `${unique}@example.com`
  const password = 'ProofUiLive123!'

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

async function createTask(token: string, title: string) {
  const res = await fetch(`${liveApiBase()}/quests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ title, proofRequirement: 'REQUIRED' })
  })
  expect(res.status).toBe(201)
  return ((await res.json()) as { data: { id: string; title: string } }).data
}

async function getGamification(token: string) {
  const res = await fetch(`${liveApiBase()}/gamification/me`, {
    headers: { Authorization: `Bearer ${token}` }
  })
  expect(res.status).toBe(200)
  return ((await res.json()) as { data: { totalXp: number | string; coinBalance: number | string } }).data
}

test.describe('INT-01C.1 Live Proof Integrity — Duplicate Rejection, Perceptual Similarity & Reward Protection', () => {
  test('exact duplicate blocked on Task & Habit, distinct photo clears error, similar photo warns & allows acknowledgement', async ({ page }) => {
    const user = await registerAndLogin(page, 'c1ui')
    const photoA = makeUniquePngBuffer('int01c1-live-photo-A', 160, 120, 0)
    // Slightly resized + mild brightness shift -> different SHA-256, same pHash structure (distance <= 10)
    const photoASimilar = makeUniquePngBuffer('int01c1-live-photo-A', 120, 90, 12)
    const photoB = makeUniquePngBuffer('int01c1-live-photo-B-distinct', 160, 120, 0)

    // 1. Complete Task 1 with photoA and verify persistence after reload
    const task1 = await createTask(user.token, 'Nhiệm vụ Gốc INT01C1')
    await page.goto(`/work/tasks/${task1.id}`)
    await page.getByTestId('detail-start-execution-btn').click()
    await expect(page.getByTestId('proof-photo-form')).toBeVisible()
    await page.getByTestId('proof-photo-input').setInputFiles({
      name: 'photo-a.png',
      mimeType: 'image/png',
      buffer: photoA
    })
    await page.getByTestId('proof-photo-submit').click()
    await expect(page.getByRole('img', { name: 'Ảnh minh chứng đã lưu' })).toBeVisible()
    await page.getByTestId('detail-complete-execution-btn').click()
    await expect(page.getByTestId('detail-execution-completed')).toBeVisible()

    await page.reload()
    await expect(page.getByTestId('completed-proof-card')).toHaveCount(1)
    const gAfterTask1 = await getGamification(user.token)
    const xpAfterTask1 = Number(gAfterTask1.totalXp)
    const coinAfterTask1 = Number(gAfterTask1.coinBalance)
    expect(xpAfterTask1).toBeGreaterThan(0)

    // 2. Task 2 tries to upload exact duplicate photoA -> rejected with Vietnamese error, Hoàn thành disabled, XP/Coin unchanged
    const task2 = await createTask(user.token, 'Nhiệm vụ Trùng Ảnh')
    await page.goto(`/work/tasks/${task2.id}`)
    await page.getByTestId('detail-start-execution-btn').click()
    await page.getByTestId('proof-photo-input').setInputFiles({
      name: 'renamed-copy.png',
      mimeType: 'image/png',
      buffer: photoA
    })
    await page.getByTestId('proof-photo-submit').click()

    const dupCard = page.getByTestId('proof-duplicate-exact-error')
    await expect(dupCard).toBeVisible()
    await expect(dupCard).toContainText('Ảnh minh chứng đã được sử dụng')
    await expect(dupCard).toContainText('Nhiệm vụ Gốc INT01C1')
    await expect(page.getByTestId('detail-complete-execution-btn')).toBeDisabled()
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '01-exact-duplicate-task-error.png'), fullPage: false })

    const gAfterDup = await getGamification(user.token)
    expect(Number(gAfterDup.totalXp)).toBe(xpAfterTask1)
    expect(Number(gAfterDup.coinBalance)).toBe(coinAfterTask1)

    // Choosing distinct photoB clears the error and completes Task 2
    await page.getByTestId('proof-photo-input').setInputFiles({
      name: 'photo-b.png',
      mimeType: 'image/png',
      buffer: photoB
    })
    await expect(dupCard).toBeHidden()
    await page.getByTestId('proof-photo-submit').click()
    await expect(page.getByTestId('detail-complete-execution-btn')).toBeEnabled()
    await page.getByTestId('detail-complete-execution-btn').click()
    await expect(page.getByTestId('detail-execution-completed')).toBeVisible()

    // 3. Task 3 uploads resized/brightness-shifted photoASimilar -> amber warning card, Hoàn thành disabled until acknowledged
    const task3 = await createTask(user.token, 'Nhiệm vụ Ảnh Tương Đồng')
    await page.goto(`/work/tasks/${task3.id}`)
    await page.getByTestId('detail-start-execution-btn').click()
    await page.getByTestId('proof-photo-input').setInputFiles({
      name: 'photo-a-similar.png',
      mimeType: 'image/png',
      buffer: photoASimilar
    })
    await page.getByTestId('proof-photo-submit').click()

    const simCard = page.getByTestId('proof-similar-warning')
    await expect(simCard).toBeVisible()
    await expect(simCard).toContainText('Ảnh minh chứng có vẻ tương đồng')
    await expect(page.getByTestId('detail-complete-execution-btn')).toBeDisabled()
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '02-similar-photo-warning.png'), fullPage: false })

    // Acknowledge similar photo -> Hoàn thành enables and succeeds
    await page.getByTestId('proof-similar-continue-btn').click()
    await expect(page.getByTestId('detail-complete-execution-btn')).toBeEnabled()
    await page.getByTestId('detail-complete-execution-btn').click()
    await expect(page.getByTestId('detail-execution-completed')).toBeVisible()

    const gBeforeHabit = await getGamification(user.token)

    // 4. Create Habit via API and try checking in with exact duplicate photoA -> rejected, Habit stays incomplete, XP/Coin unchanged
    const habitQuest = await createTask(user.token, 'Thói quen Check-in Trùng')
    const schedRes = await fetch(`${liveApiBase()}/quests/${habitQuest.id}/schedules`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${user.token}` },
      body: JSON.stringify({
        scheduleType: 'RECURRING',
        timezone: 'Asia/Ho_Chi_Minh',
        startAt: new Date(Date.now() - 86_400_000).toISOString(),
        recurrenceRule: { frequency: 'DAILY', interval: 1 }
      })
    })
    expect(schedRes.status).toBe(201)

    await page.goto('/work/habits')
    await page.getByRole('button', { name: 'Thói quen Check-in Trùng', exact: true }).click()
    await expect(page.getByTestId('proof-photo-form')).toBeVisible()
    await page.getByTestId('proof-photo-input').setInputFiles({
      name: 'habit-dup.png',
      mimeType: 'image/png',
      buffer: photoA
    })
    await page.getByTestId('proof-photo-submit').click()
    await expect(page.getByTestId('proof-duplicate-exact-error')).toBeVisible()
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, '03-habit-exact-duplicate-error.png'), fullPage: false })

    const gAfterHabitDup = await getGamification(user.token)
    expect(Number(gAfterHabitDup.totalXp)).toBe(Number(gBeforeHabit.totalXp))
    expect(Number(gAfterHabitDup.coinBalance)).toBe(Number(gBeforeHabit.coinBalance))
  })
})
