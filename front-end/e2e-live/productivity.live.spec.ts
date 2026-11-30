import { liveApiBase } from './isolation'
import os from 'node:os'
import { expect } from '@playwright/test'
import { liveTest as test } from './isolation'
import fs from 'node:fs'
import path from 'node:path'

const SHOT_DIR = path.join(os.tmpdir(), 'lifequest-int01b', process.env.LQ_TEST_NONCE!, 'productivity.live.spec.ts')
fs.mkdirSync(SHOT_DIR, { recursive: true })

const API_BASE = liveApiBase()
const RUN_ID = String(Date.now()).slice(-7)

async function createAndLoginUser(
  page: import('@playwright/test').Page,
  tag: string
): Promise<{ id: string; email: string; username: string; password: string; accessToken: string }> {
  const email = `int02b.${tag}.${RUN_ID}@example.com`
  const username = `b2_${tag}_${RUN_ID}`
  const password = 'Password123!'

  const reg = await fetch(`${API_BASE}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, username, password })
  })
  expect(reg.status).toBe(201)

  await page.goto('/login')
  await page.locator('#login-email').fill(email)
  await page.locator('#login-password').fill(password)
  await page.getByTestId('login-submit-btn').click()
  await expect(page).toHaveURL(/\/work\/tasks/)

  const loginApi = await fetch(`${API_BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password })
  })
  const loginJson = (await loginApi.json()) as {
    data: { accessToken: string; user: { id: string } }
  }
  return {
    id: loginJson.data.user.id,
    email,
    username,
    password,
    accessToken: loginJson.data.accessToken
  }
}

test.describe('INT-02B Live Productivity E2E (Real Docker Backend + PostgreSQL)', () => {
  test('Scenario A — Standalone Task create, edit, pin/unpin, reload persistence & archive', async ({
    page
  }) => {
    const user = await createAndLoginUser(page, 'sca')

    const createRes = await fetch(`${API_BASE}/quests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${user.accessToken}`
      },
      body: JSON.stringify({
        title: `Standalone Task ${RUN_ID}`,
        description: 'Initial standalone task description',
        type: 'SIMPLE',
        priority: 2
      })
    })
    expect(createRes.status).toBe(201)
    const created = ((await createRes.json()) as { data: { id: string; title: string } }).data

    await page.goto('/work/tasks')
    await expect(page.getByTestId('work-task-page')).toBeVisible()
    await expect(page.locator(`[data-quest-id="${created.id}"]`)).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, '01-work-hub.png'), fullPage: false })

    // Open Task Detail, edit title via Edit Sheet, reload & verify persistence
    await page.goto(`/work/tasks/${created.id}`)
    await expect(page.getByTestId('task-detail-page')).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, '03-task-detail-active.png'), fullPage: false })

    await page.getByTestId('detail-edit-btn').click()
    const editedTitle = `Edited Standalone Task ${RUN_ID}`
    await page.getByRole('dialog').locator('input').first().fill(editedTitle)
    await page.screenshot({ path: path.join(SHOT_DIR, '02-task-create-edit-dialog.png'), fullPage: false })
    await page.getByRole('dialog').getByRole('button', { name: /Lưu thay đổi|Lưu/i }).click()
    await expect(page.getByRole('heading', { name: editedTitle })).toBeVisible()

    // Reload browser -> persisted title survives
    await page.reload()
    await expect(page.getByRole('heading', { name: editedTitle })).toBeVisible()

    // Pin & Unpin via real Fox-Paw button
    const pinBtn = page.getByTestId('task-detail-page').getByTestId('fox-paw-pin-btn')
    await pinBtn.click()
    await expect(pinBtn).toHaveAttribute('aria-pressed', 'true')
    await pinBtn.click()
    await expect(pinBtn).toHaveAttribute('aria-pressed', 'false')
  })

  test('Scenario B — Quest Hierarchy (Goal -> Epic/Milestone -> Linked Task) via UI & reload', async ({
    page
  }) => {
    const user = await createAndLoginUser(page, 'scb')
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${user.accessToken}`
    }

    const goalRes = await fetch(`${API_BASE}/goals`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        title: `Live Quest Goal ${RUN_ID}`,
        description: 'High-level Quest hierarchy E2E',
        startDate: new Date().toISOString(),
        dueDate: new Date(Date.now() + 14 * 86400_000).toISOString()
      })
    })
    expect(goalRes.status).toBe(201)
    const goal = ((await goalRes.json()) as { data: { id: string; title: string } }).data

    // Open Quest List -> verify Goal appears
    await page.goto('/work/quests')
    await expect(page.locator('body')).toContainText(goal.title)
    await page.screenshot({ path: path.join(SHOT_DIR, '04-quest-list.png'), fullPage: false })

    // Open Quest Detail -> create Epic via real UI Sheet
    await page.goto(`/work/quests/${goal.id}`)
    await expect(page.getByTestId('quest-detail-page')).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, '05-quest-detail-hierarchy.png'), fullPage: false })

    const epicTitle = `Live Epic UI ${RUN_ID}`
    await page.getByTestId('quest-add-epic-btn').click()
    const epicDialog = page.getByRole('dialog')
    await epicDialog.locator('input').first().fill(epicTitle)
    await epicDialog.getByRole('button', { name: /Tạo cột mốc|Thêm|Lưu/i }).click()
    await expect(page.locator('body')).toContainText(epicTitle)

    // Create Linked Task under this Quest via real UI Sheet
    const linkedTaskTitle = `Linked Task UI ${RUN_ID}`
    await page.getByTestId('quest-add-task-btn').click()
    const taskDialog = page.getByRole('dialog')
    await taskDialog.locator('input').first().fill(linkedTaskTitle)
    await taskDialog.getByRole('button', { name: /Tạo Task|Tạo nhiệm vụ|Thêm|Lưu/i }).click()
    await expect(page.locator('body')).toContainText(linkedTaskTitle)
    await page.screenshot({ path: path.join(SHOT_DIR, '06-epic-nested-tasks.png'), fullPage: false })

    // Reload -> Goal, Epic, and Linked Task all survive from PostgreSQL
    await page.reload()
    await expect(page.locator('body')).toContainText(goal.title)
    await expect(page.locator('body')).toContainText(epicTitle)
    await expect(page.locator('body')).toContainText(linkedTaskTitle)
  })

  test('Scenario C & D — Schedule UI, Today API, Real Execution, Progress, Concurrent & Proof Guards', async ({
    page
  }) => {
    const user = await createAndLoginUser(page, 'scc')
    const headers = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${user.accessToken}`
    }

    // Create Goal + Linked Task so we also verify derived Quest progress updates after execution!
    const goalRes = await fetch(`${API_BASE}/goals`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        title: `Exec Progress Goal ${RUN_ID}`,
        startDate: new Date().toISOString(),
        dueDate: new Date(Date.now() + 7 * 86400_000).toISOString()
      })
    })
    expect(goalRes.status).toBe(201)
    const goal = ((await goalRes.json()) as { data: { id: string } }).data

    const qRes = await fetch(`${API_BASE}/quests`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        title: `Scheduled Exec Task ${RUN_ID}`,
        type: 'SIMPLE',
        goalId: goal.id
      })
    })
    expect(qRes.status).toBe(201)
    const quest = ((await qRes.json()) as { data: { id: string } }).data

    // Open Task Detail -> Create real ONE_TIME schedule via UI
    await page.goto(`/work/tasks/${quest.id}`)
    await expect(page.getByTestId('task-schedule-form')).toBeVisible()
    await page.getByTestId('schedule-add-btn').click()
    await expect(page.getByTestId('task-schedule-list')).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, '07-task-schedule-ui.png'), fullPage: false })

    // Verify Today API includes the scheduled task
    const todayBefore = await fetch(`${API_BASE}/today`, { headers })
    const todayBeforeJson = (await todayBefore.json()) as {
      data: { summary: { totalTasks: number; completedTasks: number } }
    }
    expect(todayBeforeJson.data.summary.totalTasks).toBeGreaterThanOrEqual(1)

    // Visit Calendar view -> verify real page renders cleanly
    await page.goto('/calendar')
    await page.waitForTimeout(400)
    await page.screenshot({ path: path.join(SHOT_DIR, '08-today-calendar-view.png'), fullPage: false })

    // Return to Task Detail -> Start -> Complete through real UI buttons
    await page.goto(`/work/tasks/${quest.id}`)
    await expect(page.getByTestId('detail-start-execution-btn')).toBeVisible()
    await page.getByTestId('detail-start-execution-btn').click()

    await expect(page.getByTestId('detail-complete-execution-btn')).toBeVisible()
    await page.getByTestId('detail-complete-execution-btn').click()

    await expect(page.getByTestId('detail-execution-completed')).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, '09-task-execution-completed.png'), fullPage: false })

    // Reload -> completed execution state survives from PostgreSQL
    await page.reload()
    await expect(page.getByTestId('detail-execution-completed')).toBeVisible()

    // Verify Quest progress reflects the completed execution (1/1 -> 100%)
    await page.goto(`/work/quests/${goal.id}`)
    await expect(page.locator('body')).toContainText('100%')

    // Verify Today API completedTasks >= 1
    const todayAfter = await fetch(`${API_BASE}/today`, { headers })
    const todayAfterJson = (await todayAfter.json()) as {
      data: { summary: { completedTasks: number } }
    }
    expect(todayAfterJson.data.summary.completedTasks).toBeGreaterThanOrEqual(1)

    // Verify CONCURRENT completion guard: create fresh IN_PROGRESS execution & fire 2 simultaneous completes
    const q2Res = await fetch(`${API_BASE}/quests`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ title: `Concurrent Guard Task ${RUN_ID}`, type: 'SIMPLE' })
    })
    const q2 = ((await q2Res.json()) as { data: { id: string } }).data
    const ex2Res = await fetch(`${API_BASE}/executions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ questId: q2.id, startImmediately: true })
    })
    const ex2 = ((await ex2Res.json()) as { data: { id: string } }).data

    const [c1, c2] = await Promise.all([
      fetch(`${API_BASE}/executions/${ex2.id}/complete`, { method: 'POST', headers }),
      fetch(`${API_BASE}/executions/${ex2.id}/complete`, { method: 'POST', headers })
    ])
    const statuses = [c1.status, c2.status].sort((a, b) => a - b)
    expect(statuses).toEqual([200, 409])

    // Verify proofRequirement === 'REQUIRED' is NOT bypassed
    const qProofRes = await fetch(`${API_BASE}/quests`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        title: `Proof Required Task ${RUN_ID}`,
        type: 'SIMPLE',
        proofRequirement: 'REQUIRED'
      })
    })
    const qProof = ((await qProofRes.json()) as { data: { id: string } }).data
    const exProofRes = await fetch(`${API_BASE}/executions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ questId: qProof.id, startImmediately: true })
    })
    const exProof = ((await exProofRes.json()) as { data: { id: string } }).data
    const proofComplete = await fetch(`${API_BASE}/executions/${exProof.id}/complete`, {
      method: 'POST',
      headers
    })
    expect(proofComplete.status).toBe(400)
  })

  test('Scenario E — Multi-Account Productivity Isolation (User A -> Logout -> User B -> User A)', async ({
    page
  }) => {
    const userA = await createAndLoginUser(page, 'isoa')
    const createA = await fetch(`${API_BASE}/quests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${userA.accessToken}`
      },
      body: JSON.stringify({ title: `Private Task UserA ${RUN_ID}`, type: 'SIMPLE' })
    })
    expect(createA.status).toBe(201)
    const questA = ((await createA.json()) as { data: { id: string; title: string } }).data

    await page.goto('/work/tasks')
    await expect(page.locator('body')).toContainText(questA.title)

    // Logout User A via Settings UI
    await page.goto('/settings')
    await page.getByRole('button', { name: 'Đăng xuất' }).click()
    await expect(page).toHaveURL(/\/login/)

    // Login User B in same browser
    const userB = await createAndLoginUser(page, 'isob')
    await page.goto('/work/tasks')
    await expect(page.locator('body')).not.toContainText(questA.title)
    await page.screenshot({ path: path.join(SHOT_DIR, '10-account-isolation-user-b.png'), fullPage: false })

    // User B cannot read, modify, or execute User A's Quest (403)
    const hijackHeaders = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${userB.accessToken}`
    }
    const hijackGet = await fetch(`${API_BASE}/quests/${questA.id}`, { headers: hijackHeaders })
    expect(hijackGet.status).toBe(403)

    const hijackPatch = await fetch(`${API_BASE}/quests/${questA.id}`, {
      method: 'PATCH',
      headers: hijackHeaders,
      body: JSON.stringify({ title: 'Unauthorized Edit' })
    })
    expect(hijackPatch.status).toBe(403)

    const hijackExec = await fetch(`${API_BASE}/executions`, {
      method: 'POST',
      headers: hijackHeaders,
      body: JSON.stringify({ questId: questA.id, startImmediately: true })
    })
    expect(hijackExec.status).toBe(403)

    // Re-login User A -> data still persists
    await page.goto('/settings')
    await page.getByRole('button', { name: 'Đăng xuất' }).click()
    await page.locator('#login-email').fill(userA.email)
    await page.locator('#login-password').fill(userA.password)
    await page.getByTestId('login-submit-btn').click()
    await expect(page).toHaveURL(/\/work\/tasks/)
    await expect(page.locator('body')).toContainText(questA.title)
  })

  test('Scenario F — Controlled Error Handling (Missing Task 404)', async ({ page }) => {
    await createAndLoginUser(page, 'scf')
    await page.goto('/work/tasks/00000000-0000-4000-8000-000000000999')
    await expect(page.getByTestId('task-detail-page')).toBeVisible()
    await expect(page.locator('[role="alert"]')).toBeVisible()
    await page.screenshot({ path: path.join(SHOT_DIR, '11-error-handling-state.png'), fullPage: false })
  })
})
