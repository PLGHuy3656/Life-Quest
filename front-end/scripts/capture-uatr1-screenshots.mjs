import { chromium } from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'

const BASE_URL = process.env.UATR1_WEB_URL || 'http://127.0.0.1:45831'
const API_URL = process.env.UATR1_API_URL || 'http://127.0.0.1:45832/api/v1'
const OUT_DIR = path.resolve(
  'D:/Development/LifeQuest_Worktrees/Anti_Social/docs/integration/screenshots/merge03_uat_r1'
)

fs.mkdirSync(OUT_DIR, { recursive: true })

async function api(pathname, { method = 'GET', token, body } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body) headers['Content-Type'] = 'application/json'
  const res = await fetch(`${API_URL}${pathname}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(`API ${method} ${pathname} failed ${res.status}: ${JSON.stringify(data)}`)
  }
  return data
}

const ts = Date.now().toString(36)

async function registerUser(prefix, displayName, bio) {
  const username = `${prefix}_${ts}`
  const email = `${username}@example.com`
  const password = 'Password123!'
  await api('/auth/register', { method: 'POST', body: { username, email, password } })
  const login = await api('/auth/login', { method: 'POST', body: { email, password } })
  const token = login.data.accessToken
  await api('/users/me', {
    method: 'PATCH',
    token,
    body: { displayName, bio },
  })
  const me = await api('/users/me', { token })
  return {
    id: me.data.id,
    username,
    email,
    password,
    displayName,
    token,
    refreshToken: login.data.refreshToken,
  }
}

async function loginInPage(page, user) {
  await page.goto(`${BASE_URL}/login`, { waitUntil: 'networkidle' })
  await page.getByLabel(/Email/i).fill(user.email)
  await page.getByLabel(/Mật khẩu/i).fill(user.password)
  await page.getByRole('button', { name: /Đăng nhập/i }).click()
  await page.waitForURL((url) => !url.pathname.includes('/login'), { timeout: 20000 })
  await page.waitForTimeout(800)
}

async function main() {
  // 1. Seed 3 clean real accounts (Alice = viewer, Bob = friend with posts & DM, Charlie = friend with NO DM yet for UAT-06 search!)
  const alice = await registerUser('uatr1_alice', 'Minh Anh', 'Đang chinh phục hành trình LifeQuest 2026')
  const bob = await registerUser('uatr1_bob', 'Hoàng Nam', 'Chạy bộ mỗi sáng & đọc 20 trang sách')
  const charlie = await registerUser('uatr1_charlie', 'Khánh Linh', 'Tập trung hoàn thiện mục tiêu IELTS')

  // Alice <-> Bob friends, Alice <-> Charlie friends
  const reqBob = await api('/friend-requests', { method: 'POST', token: alice.token, body: { receiverId: bob.id } })
  await api(`/friend-requests/${reqBob.data.id}/accept`, { method: 'POST', token: bob.token })

  const reqCharlie = await api('/friend-requests', { method: 'POST', token: alice.token, body: { receiverId: charlie.id } })
  await api(`/friend-requests/${reqCharlie.data.id}/accept`, { method: 'POST', token: charlie.token })

  // Bob creates a FRIENDS post + Alice saves it
  const bobPost = await api('/posts', {
    method: 'POST',
    token: bob.token,
    body: {
      caption: 'Vừa hoàn thành 5km chạy sáng sớm cùng LifeQuest! Cảm giác thật sảng khoái cho ngày mới.',
      visibility: 'FRIENDS',
    },
  })
  const bobPostId = bobPost.data.id
  await api(`/posts/${bobPostId}/save`, { method: 'POST', token: alice.token })

  // Direct conversation Alice <-> Bob with searchable messages + POST_SHARE + one message to recall
  const dm = await api('/conversations/direct', {
    method: 'POST',
    token: alice.token,
    body: { targetUserId: bob.id },
  })
  const dmId = dm.data.id
  await api(`/conversations/${dmId}/messages`, {
    method: 'POST',
    token: bob.token,
    body: { type: 'TEXT', content: 'Chào Minh Anh! Hôm nay mình cùng giữ chuỗi tập trung nhé.', clientTempId: crypto.randomUUID() },
  })
  await api(`/conversations/${dmId}/messages`, {
    method: 'POST',
    token: alice.token,
    body: { type: 'TEXT', content: 'Nhất trí luôn! Mình sẽ hoàn thành mục tiêu IELTS tuần này.', clientTempId: crypto.randomUUID() },
  })
  await api(`/conversations/${dmId}/messages`, {
    method: 'POST',
    token: alice.token,
    body: { type: 'POST_SHARE', sharedPostId: bobPostId, content: 'Bài viết truyền cảm hứng quá!', clientTempId: crypto.randomUUID() },
  })
  await api(`/conversations/${dmId}/messages`, {
    method: 'POST',
    token: alice.token,
    body: { type: 'TEXT', content: 'Tin nhắn thử nghiệm sẽ được thu hồi ngay sau đây.', clientTempId: crypto.randomUUID() },
  })

  // Group conversation Alice + Bob (accepted)
  const grp = await api('/conversations/group', {
    method: 'POST',
    token: alice.token,
    body: { name: 'Nhóm Đồng Hành 2026', memberIds: [bob.id] },
  })
  const grpId = grp.data.conversation.id
  const bobInv = grp.data.invitations[0]
  await api(`/conversations/invitations/${bobInv.id}/respond`, {
    method: 'POST',
    token: bob.token,
    body: { accept: true },
  })
  await api(`/conversations/${grpId}/messages`, {
    method: 'POST',
    token: alice.token,
    body: { type: 'TEXT', content: 'Chào mừng mọi người đến với Nhóm Đồng Hành 2026!', clientTempId: crypto.randomUUID() },
  })

  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } })
  const page = await context.newPage()

  try {
    await loginInPage(page, alice)

    // 1. Friend Profile (UAT-01 + UAT-04)
    await page.goto(`${BASE_URL}/profile/${bob.id}`, { waitUntil: 'networkidle' })
    await page.getByTestId('live-friend-profile').waitFor({ state: 'visible', timeout: 15000 })
    await page.getByTestId('friend-profile-message-btn').waitFor({ state: 'visible', timeout: 10000 })
    await page.waitForTimeout(500)
    await page.screenshot({ path: path.join(OUT_DIR, '01_friend_profile.png'), fullPage: false })
    console.log('CAPTURED 01_friend_profile.png')

    // 2. Saved Posts in Own Profile (UAT-02)
    await page.goto(`${BASE_URL}/profile`, { waitUntil: 'networkidle' })
    await page.getByTestId('profile-tab-saved').waitFor({ state: 'visible', timeout: 15000 })
    await page.getByTestId('profile-tab-saved').click()
    await page.getByTestId('profile-saved-panel').waitFor({ state: 'visible', timeout: 10000 })
    await page.waitForTimeout(600)
    await page.screenshot({ path: path.join(OUT_DIR, '02_saved_posts_profile.png'), fullPage: false })
    console.log('CAPTURED 02_saved_posts_profile.png')

    // 3. Share Modal (UAT-03)
    await page.goto(`${BASE_URL}/`, { waitUntil: 'networkidle' })
    await page.getByTestId('post-share-btn').first().waitFor({ state: 'visible', timeout: 15000 })
    await page.getByTestId('post-share-btn').first().click()
    await page.getByTestId('share-post-modal').waitFor({ state: 'visible', timeout: 10000 })
    await page.waitForTimeout(400)
    await page.screenshot({ path: path.join(OUT_DIR, '03_share_modal.png'), fullPage: false })
    console.log('CAPTURED 03_share_modal.png')

    // 4. Messenger Search Results (UAT-06: Conversations + Accepted Friend Charlie without existing DM!)
    await page.goto(`${BASE_URL}/messages`, { waitUntil: 'networkidle' })
    await page.getByTestId('messenger-search-input').waitFor({ state: 'visible', timeout: 15000 })
    await page.getByTestId('messenger-search-input').fill('Khánh')
    await page.getByTestId(`messenger-search-friend-${charlie.id}`).waitFor({ state: 'visible', timeout: 10000 })
    await page.waitForTimeout(400)
    await page.screenshot({ path: path.join(OUT_DIR, '04_messenger_search.png'), fullPage: false })
    console.log('CAPTURED 04_messenger_search.png')
    await page.getByTestId('messenger-search-input').fill('')

    // 5. Group Creation Modal (UAT-05)
    await page.getByTestId('messenger-new-chat-btn').click()
    await page.getByTestId('group-create-modal').waitFor({ state: 'visible', timeout: 10000 })
    await page.getByTestId('group-create-name-input').fill('CLB Đọc Sách Sáng')
    await page.getByTestId(`group-friend-option-${bob.id}`).click()
    await page.getByTestId(`group-friend-option-${charlie.id}`).click()
    await page.waitForTimeout(400)
    await page.screenshot({ path: path.join(OUT_DIR, '05_group_create_modal.png'), fullPage: false })
    console.log('CAPTURED 05_group_create_modal.png')
    await page.getByTestId('group-create-cancel-btn').click()

    // 6. Direct Conversation Details (UAT-07)
    await page.getByTestId(`messenger-conv-item-${dmId}`).click()
    await page.getByTestId('messenger-timeline').waitFor({ state: 'visible', timeout: 10000 })
    await page.getByTestId('messenger-toggle-details-btn').click()
    await page.getByTestId('messenger-details-panel').waitFor({ state: 'visible', timeout: 10000 })
    await page.waitForTimeout(500)
    await page.screenshot({ path: path.join(OUT_DIR, '06_direct_conversation_details.png'), fullPage: false })
    console.log('CAPTURED 06_direct_conversation_details.png')

    // 10. Message Search Results in Direct Conversation Details (UAT-10)
    await page.getByTestId('details-message-search-input').fill('IELTS')
    await page.getByTestId('details-message-search-submit').click()
    await page.getByTestId('details-message-search-results').waitFor({ state: 'visible', timeout: 10000 })
    await page.waitForTimeout(400)
    await page.screenshot({ path: path.join(OUT_DIR, '10_message_search_results.png'), fullPage: false })
    console.log('CAPTURED 10_message_search_results.png')

    // 8. Message Action Menu (UAT-09)
    await page.getByTestId('messenger-close-details-btn').click()
    await page.waitForTimeout(300)
    const actionBtns = page.getByTestId('message-action-btn')
    await actionBtns.last().click()
    await page.getByTestId('message-action-menu').waitFor({ state: 'visible', timeout: 10000 })
    await page.waitForTimeout(300)
    await page.screenshot({ path: path.join(OUT_DIR, '08_message_action_menu.png'), fullPage: false })
    console.log('CAPTURED 08_message_action_menu.png')

    // 9. Recalled Message (UAT-09)
    await page.getByTestId('message-recall-btn').click()
    await page.getByTestId('message-recall-confirm-btn').click()
    await page.getByTestId('messenger-recalled-message').first().waitFor({ state: 'visible', timeout: 10000 })
    await page.waitForTimeout(500)
    await page.screenshot({ path: path.join(OUT_DIR, '09_recalled_message.png'), fullPage: false })
    console.log('CAPTURED 09_recalled_message.png')

    // 7. Group Conversation Details (UAT-07)
    await page.getByTestId(`messenger-conv-item-${grpId}`).click()
    await page.getByTestId('messenger-timeline').waitFor({ state: 'visible', timeout: 10000 })
    await page.getByTestId('messenger-toggle-details-btn').click()
    await page.getByTestId('details-group-members-section').waitFor({ state: 'visible', timeout: 10000 })
    await page.waitForTimeout(500)
    await page.screenshot({ path: path.join(OUT_DIR, '07_group_conversation_details.png'), fullPage: false })
    console.log('CAPTURED 07_group_conversation_details.png')

    // 11. Floating Chat Window (Composer Polish + no PREVIEW pill + synced recall)
    await page.getByTestId(`messenger-conv-item-${dmId}`).click()
    await page.getByTestId('messenger-popout-bubble-btn').click()
    await page.locator('a[href="/"]').first().click()
    await page.waitForTimeout(800)
    const bubbleBtn = page.locator('[data-testid^="floating-chat-bubble-"]').first()
    if (await bubbleBtn.isVisible()) {
      await bubbleBtn.click()
    }
    await page.getByTestId('floating-chat-window').waitFor({ state: 'visible', timeout: 10000 })
    await page.waitForTimeout(500)
    await page.screenshot({ path: path.join(OUT_DIR, '11_floating_chat.png'), fullPage: false })
    console.log('CAPTURED 11_floating_chat.png')

    console.log('ALL 11 SCREENSHOTS CAPTURED SUCCESSFULLY')
  } finally {
    await browser.close()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
