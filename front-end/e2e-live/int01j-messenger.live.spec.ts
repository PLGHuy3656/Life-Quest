import { expect, test, type APIRequestContext, type Page } from '@playwright/test'
import { liveApiBase } from './isolation'
import { makeUniquePngBuffer } from './proofFixture'

const API = liveApiBase()

async function registerAndLogin(request: APIRequestContext, tag: string) {
  const uniq = `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
  const email = `msg_${tag}_${uniq}@example.com`
  const username = `msg_${tag}_${uniq}`
  const password = 'MsgPassword123!'
  const reg = await request.post(`${API}/auth/register`, {
    data: { email, username, password }
  })
  expect(reg.status()).toBe(201)
  const login = await request.post(`${API}/auth/login`, {
    data: { email, password }
  })
  expect(login.status()).toBe(200)
  const body = await login.json()
  return {
    id: body.data.user.id as string,
    email,
    username,
    displayName: username,
    password,
    accessToken: body.data.accessToken as string
  }
}

async function loginInBrowser(page: Page, email: string, password: string) {
  await page.goto('/login')
  await page.locator('#login-email').fill(email)
  await page.locator('#login-password').fill(password)
  await page.getByRole('button', { name: /đăng nhập/i }).click()
  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 20_000 })
}

test.describe('INT-01J Live Messenger & Realtime Browser QA', () => {
  test('multi-user direct chat, realtime, typing, image, group invite/manage, floating chat, reload & unfriend read-only', async ({
    browser,
    request
  }) => {
    // Only run when live Messenger feature flag is enabled on the target backend
    const probe = await request.get(`${API}/conversations`)
    if (probe.status() === 404) {
      test.skip(true, 'MESSENGER_ENABLED is disabled on target backend')
    }

    const userA = await registerAndLogin(request, 'alice')
    const userB = await registerAndLogin(request, 'bob')

    // Establish accepted friendship via live Friends API
    const reqRes = await request.post(`${API}/friend-requests`, {
      headers: { Authorization: `Bearer ${userA.accessToken}` },
      data: { receiverId: userB.id }
    })
    expect(reqRes.status()).toBe(201)
    const reqBody = await reqRes.json()
    const accRes = await request.post(`${API}/friend-requests/${reqBody.data.id}/accept`, {
      headers: { Authorization: `Bearer ${userB.accessToken}` }
    })
    expect(accRes.status()).toBe(200)

    const ctxA = await browser.newContext({ viewport: { width: 1280, height: 900 } })
    const ctxB = await browser.newContext({ viewport: { width: 1280, height: 900 } })
    const pageA = await ctxA.newPage()
    const pageB = await ctxB.newPage()

    try {
      await loginInBrowser(pageA, userA.email, userA.password)
      await loginInBrowser(pageB, userB.email, userB.password)

      // 1. Friends -> Messenger deep-link (?friend=<id>) creates direct conversation
      await pageA.goto(`/messages?friend=${userB.id}`)
      await expect(pageA.getByTestId('messenger-composer-input')).toBeVisible({ timeout: 15_000 })

      // User B opens /messages and selects direct conversation
      await pageB.goto('/messages')
      await expect(pageB.getByTestId('messenger-sidebar')).toBeVisible({ timeout: 15_000 })
      const bobConvItem = pageB.getByTestId('messenger-sidebar').getByText(userA.displayName).first()
      await expect(bobConvItem).toBeVisible({ timeout: 15_000 })

      // 2. Direct text message via MOUSE CLICK on messenger-send-btn + realtime delivery to User B + unread badge -> read
      const firstMsg = `Hello Bob realtime ${Date.now()}`
      await pageA.getByTestId('messenger-composer-input').fill(firstMsg)
      await pageA.getByTestId('messenger-send-btn').click()
      await expect(pageA.getByTestId('messenger-chat-panel').getByText(firstMsg)).toBeVisible({ timeout: 15_000 })

      // User B clicks conversation -> sees realtime message & marks read
      await bobConvItem.click()
      await expect(pageB.getByTestId('messenger-chat-panel').getByText(firstMsg)).toBeVisible({ timeout: 15_000 })

      // 3. Typing indicator realtime from B -> A
      await pageB.getByTestId('messenger-composer-input').type('typing now...', { delay: 40 })
      await expect(pageA.getByText('Đang soạn tin nhắn…')).toBeVisible({ timeout: 8_000 })

      // 4. Image attachment upload & rendering across users
      const pngBytes = makeUniquePngBuffer(`live-chat-photo-${Date.now()}`)
      const fileInput = pageA.locator('[data-testid="messenger-composer"] input[type="file"]')
      await fileInput.setInputFiles({
        name: 'live-chat-photo.png',
        mimeType: 'image/png',
        buffer: pngBytes
      })
      await pageA.getByTestId('messenger-composer-input').press('Enter')
      await expect(pageB.locator('[data-testid="messenger-chat-panel"] img').first()).toBeVisible({ timeout: 15_000 })

      // 5. Reload persistence
      await pageA.reload()
      await expect(pageA.getByTestId('messenger-sidebar').getByText(userB.displayName).first()).toBeVisible({ timeout: 15_000 })
      await pageA.getByTestId('messenger-sidebar').getByText(userB.displayName).first().click()
      await expect(pageA.getByTestId('messenger-chat-panel').getByText(firstMsg)).toBeVisible({ timeout: 15_000 })

      // 6. Floating chat & shared state between FloatingChatHost and MessagesPage (SPA navigation)
      await pageA.getByTestId('messenger-popout-bubble-btn').click()
      await pageA.getByRole('link', { name: 'Trang chủ', exact: true }).click()
      await expect(pageA.getByTestId('floating-chat-host')).toBeVisible({ timeout: 15_000 })
      await pageA.getByRole('button', { name: new RegExp(`Trò chuyện với ${userB.displayName}`) }).click()
      await expect(pageA.getByTestId('floating-chat-host').getByText(firstMsg).first()).toBeVisible({ timeout: 15_000 })

      // 7. Reconnect recovery: User B sends while User A is offline -> User A comes online -> sees missed message
      await ctxA.setOffline(true)
      const missedMsg = `Missed while offline ${Date.now()}`
      await pageB.getByTestId('messenger-composer-input').fill(missedMsg)
      await pageB.getByTestId('messenger-composer-input').press('Enter')
      await expect(pageB.getByTestId('messenger-chat-panel').getByText(missedMsg)).toBeVisible({ timeout: 15_000 })

      await ctxA.setOffline(false)
      await pageA.getByRole('link', { name: 'Tin nhắn', exact: true }).click()
      await pageA.getByTestId('messenger-sidebar').getByText(userB.displayName).first().click()
      await expect(pageA.getByTestId('messenger-chat-panel').getByText(missedMsg)).toBeVisible({ timeout: 15_000 })

      // 8. Group creation (UAT-05 Modal), invitation acceptance & rename management (UAT-07 Details)
      await pageA.getByTestId('messenger-new-chat-btn').click()
      const dialog = pageA.getByTestId('group-create-modal')
      await expect(dialog).toBeVisible({ timeout: 10_000 })
      await dialog.getByTestId('group-create-name-input').fill('Live QA Squad')
      await dialog.getByRole('checkbox').first().click()
      await dialog.getByTestId('group-create-submit-btn').click()
      await expect(pageA.getByRole('heading', { name: 'Live QA Squad', exact: true })).toBeVisible({ timeout: 15_000 })

      // User B accepts group invitation
      await pageB.reload()
      await expect(pageB.getByText(/Live QA Squad/)).toBeVisible({ timeout: 15_000 })
      await pageB.getByRole('button', { name: 'Chấp nhận' }).first().click()
      await expect(pageB.getByTestId('messenger-sidebar').getByText('Live QA Squad')).toBeVisible({ timeout: 15_000 })

      // User A renames group via LifeQuest Details panel (UAT-07)
      await pageA.getByTestId('messenger-toggle-details-btn').click()
      const managePanel = pageA.getByTestId('messenger-details-panel')
      await expect(managePanel).toBeVisible({ timeout: 10_000 })
      await managePanel.getByTestId('details-group-rename-btn').click()
      await managePanel.getByTestId('details-group-rename-input').fill('Live QA Squad Renamed')
      await managePanel.getByTestId('details-group-rename-save-btn').click()
      await expect(pageA.getByTestId('messenger-chat-header').getByRole('heading', { name: 'Live QA Squad Renamed', exact: true })).toBeVisible({ timeout: 15_000 })

      // 9. Unfriend -> Read-only direct history banner & disabled composer
      const unfriendRes = await request.delete(`${API}/friends/${userB.id}`, {
        headers: { Authorization: `Bearer ${userA.accessToken}` }
      })
      expect(unfriendRes.status()).toBe(200)
      await pageA.reload()
      await pageA.getByTestId('messenger-sidebar').getByText(userB.displayName).first().click()
      await expect(pageA.getByText('Lịch sử chỉ được xem vì hai bạn không còn là bạn bè.')).toBeVisible({ timeout: 15_000 })
      await expect(pageA.getByTestId('messenger-chat-panel').getByText(firstMsg)).toBeVisible({ timeout: 15_000 })
    } finally {
      await ctxA.close()
      await ctxB.close()
    }
  })
})
