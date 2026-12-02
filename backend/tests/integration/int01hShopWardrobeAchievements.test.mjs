import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { assertLiveIsolation, openVerifiedTestDatabase, testApiBase } from '../support/liveIsolation.mjs'
import { makeSeededPng } from '../support/proofFixture.mjs'

const API = testApiBase()

async function apiJson(method, route, { token = null, body = null, headers = {} } = {}) {
  const reqHeaders = { ...headers }
  if (token) reqHeaders.Authorization = `Bearer ${token}`
  if (body !== null) reqHeaders['Content-Type'] = 'application/json'
  const res = await fetch(`${API}${route}`, {
    method,
    headers: reqHeaders,
    body: body !== null ? JSON.stringify(body) : undefined
  })
  const text = await res.text()
  let data = null
  try {
    data = JSON.parse(text)
  } catch {
    data = text
  }
  return { status: res.status, data }
}

async function registerAndLogin(prefix) {
  const s = `${prefix}_${Date.now()}_${Math.floor(Math.random() * 1e6)}`
  const user = { username: s, email: `${s}@qa.example.com`, password: 'Password123!' }
  const reg = await apiJson('POST', '/auth/register', { body: user })
  assert.equal(reg.status, 201)
  const login = await apiJson('POST', '/auth/login', { body: { email: user.email, password: user.password } })
  assert.equal(login.status, 200)
  return {
    id: login.data.data.user.id,
    token: login.data.data.accessToken
  }
}

async function completeTaskWithProof(token, title, priority = 1) {
  const q = await apiJson('POST', '/quests', { token, body: { title, type: 'SIMPLE', priority } })
  assert.equal(q.status, 201)
  const ex = await apiJson('POST', '/executions', { token, body: { questId: q.data.data.id } })
  assert.equal(ex.status, 201)
  const exId = ex.data.data.id
  assert.equal((await apiJson('POST', `/executions/${exId}/start`, { token })).status, 200)
  const png = await makeSeededPng(`int01h-${exId}-${Date.now()}`)
  const up = await fetch(`${API}/media/executions/${exId}/proof`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'image/png' },
    body: png
  })
  assert.equal(up.status, 200)
  const comp = await apiJson('POST', `/executions/${exId}/complete`, { token, body: {} })
  assert.equal(comp.status, 200)
  return comp.data.data
}

test('INT-01H: Atomic Shop Purchase, Concurrency, Wardrobe Slots, Achievements & Isolation (18 scenarios)', async () => {
  await assertLiveIsolation()

  const alice = await registerAndLogin('i01h_a')
  const bob = await registerAndLogin('i01h_b')

  // Friend Alice & Bob
  const fr = await apiJson('POST', '/friend-requests', { token: alice.token, body: { receiverId: bob.id } })
  assert.equal(fr.status, 201)
  assert.equal((await apiJson('POST', `/friend-requests/${fr.data.data.id}/accept`, { token: bob.token })).status, 200)

  // Verify authoritative catalog (34 verified non-fixture items: 18 Fox + 5 Profile Frames + 5 Titles + 2 Chat BGs + 2 Chat Frames + 2 Album Frames)
  const catRes = await apiJson('GET', '/rewards', { token: alice.token })
  assert.equal(catRes.status, 200)
  const catalog = catRes.data.data
  assert.equal(catalog.length, 34)
  assert.ok(!catalog.some((i) => i.code.startsWith('slot_test_')), 'Fixtures must not be sold in Shop')
  assert.ok(catalog.some((i) => i.category === 'CHAT_FRAME' && i.code === 'p2-chat-bubble-teal'))
  assert.ok(catalog.some((i) => i.category === 'CHAT_BACKGROUND' && i.code === 'p2-chat-bg-meadow'))
  assert.ok(catalog.some((i) => i.category === 'PROFILE_FRAME' && i.code === 'frame-forest-compass'))
  assert.ok(catalog.some((i) => i.category === 'PROFILE_TITLE' && i.code === 'title-maple-explorer'))
  assert.ok(catalog.some((i) => i.category === 'ALBUM_FRAME' && i.code === 'p2-album-frame-polaroid'))

  const headband = catalog.find((i) => i.code === 'sports_headband') // 60 Coin, HEAD
  const glasses = catalog.find((i) => i.code === 'student_glasses') // 70 Coin, FACE
  const cap = catalog.find((i) => i.code === 'student_cap') // 80 Coin, HEAD
  const magnifier = catalog.find((i) => i.code === 'explorer_magnifier') // 90 Coin, HAND_RIGHT
  assert.ok(headband && glasses && cap && magnifier)

  // Scenario 2: Insufficient Coin rejection (Alice starts at 0 Coin)
  const insuff = await apiJson('POST', `/rewards/${headband.id}/purchase`, { token: alice.token })
  assert.equal(insuff.status, 400)
  assert.equal(insuff.data.error.code, 'INSUFFICIENT_COINS')

  // Seed real completed Task (priority 1 = HIGH -> +30 XP, +15 Coin) + top up exact test balance via DB for concurrency tests
  await completeTaskWithProof(alice.token, 'Nhiệm vụ đầu tiên INT-01H', 1)
  const gamAfterTask = await apiJson('GET', '/gamification/me', { token: alice.token })
  assert.equal(gamAfterTask.data.data.coinBalance, 15)

  // Give Alice +205 Coin (= 220 total) in isolated QA DB so she can test multiple purchases + tight concurrency
  const db = await openVerifiedTestDatabase()
  try {
    await db.query('UPDATE "UserGamification" SET "coinBalance" = 220 WHERE "userId" = $1', [alice.id])
  } finally {
    await db.end()
  }

  // Scenario 1 + 4 + 8: Valid purchase + Server-side price validation (ignores client priceCoin: 1) + Idempotency replay
  const idemKey = `buy-headband-${randomUUID()}`
  const buy1 = await apiJson('POST', `/rewards/${headband.id}/purchase`, {
    token: alice.token,
    headers: { 'x-idempotency-key': idemKey },
    body: { priceCoin: 1 } // must be ignored!
  })
  assert.equal(buy1.status, 201)
  assert.equal(buy1.data.data.newBalance, 160, 'Must charge authoritative 60 Coin, never client priceCoin=1')
  assert.equal(buy1.data.data.idempotentReplay, false)

  // Duplicate request with same idempotency key -> 200 replay, NO double charge
  const buy1Replay = await apiJson('POST', `/rewards/${headband.id}/purchase`, {
    token: alice.token,
    headers: { 'x-idempotency-key': idemKey }
  })
  assert.equal(buy1Replay.status, 200)
  assert.equal(buy1Replay.data.data.idempotentReplay, true)
  assert.equal(buy1Replay.data.data.newBalance, 160)

  // Scenario 3: Already owned item rejection without charging (new key)
  const buy1Dup = await apiJson('POST', `/rewards/${headband.id}/purchase`, { token: alice.token })
  assert.equal(buy1Dup.status, 409)
  assert.equal(buy1Dup.data.error.code, 'ALREADY_OWNED')
  assert.equal((await apiJson('GET', '/gamification/me', { token: alice.token })).data.data.coinBalance, 160)

  // Scenario 5: Concurrent purchase of the SAME cosmetic (glasses = 70 Coin) -> exactly 1 succeeds, balance = 90
  const [cSame1, cSame2, cSame3] = await Promise.all([
    apiJson('POST', `/rewards/${glasses.id}/purchase`, { token: alice.token }),
    apiJson('POST', `/rewards/${glasses.id}/purchase`, { token: alice.token }),
    apiJson('POST', `/rewards/${glasses.id}/purchase`, { token: alice.token })
  ])
  const sameOk = [cSame1, cSame2, cSame3].filter((r) => r.status === 201)
  const same409 = [cSame1, cSame2, cSame3].filter((r) => r.status === 409)
  assert.equal(sameOk.length, 1, 'Exactly one concurrent same-item purchase must succeed')
  assert.equal(same409.length, 2, 'Remaining concurrent same-item purchases must fail with 409')
  assert.equal((await apiJson('GET', '/gamification/me', { token: alice.token })).data.data.coinBalance, 90)

  // Scenario 6: Concurrent purchase of DIFFERENT cosmetics with limited balance (90 Coin vs cap 80 + magnifier 90)
  // At most ONE can succeed, balance must NEVER go negative!
  const [cDiff1, cDiff2] = await Promise.all([
    apiJson('POST', `/rewards/${cap.id}/purchase`, { token: alice.token }),
    apiJson('POST', `/rewards/${magnifier.id}/purchase`, { token: alice.token })
  ])
  const diffOk = [cDiff1, cDiff2].filter((r) => r.status === 201)
  const diffFail = [cDiff1, cDiff2].filter((r) => r.status === 400)
  assert.equal(diffOk.length, 1, 'Only one cosmetic can fit in 90 Coin balance')
  assert.equal(diffFail.length, 1, 'Second concurrent cosmetic must fail with INSUFFICIENT_COINS')
  const balAfterDiff = (await apiJson('GET', '/gamification/me', { token: alice.token })).data.data.coinBalance
  assert.ok(balAfterDiff >= 0, 'Coin balance must NEVER be negative')

  // Scenario 7: Concurrent reward credit (Task +15 Coin) and Shop purchase (set balance = 80 first, buy remaining 80/90 item)
  const db2 = await openVerifiedTestDatabase()
  try {
    await db2.query('UPDATE "UserGamification" SET "coinBalance" = 100 WHERE "userId" = $1', [alice.id])
  } finally {
    await db2.end()
  }
  const remainingItem = cDiff1.status === 201 ? magnifier : cap // 90 or 80 Coin
  const qConc = await apiJson('POST', '/quests', { token: alice.token, body: { title: 'Concurrent Reward Task', type: 'SIMPLE', priority: 1 } })
  const exConc = await apiJson('POST', '/executions', { token: alice.token, body: { questId: qConc.data.data.id } })
  const exConcId = exConc.data.data.id
  await apiJson('POST', `/executions/${exConcId}/start`, { token: alice.token })
  const pngConc = await makeSeededPng(`int01h-conc-${Date.now()}`)
  await fetch(`${API}/media/executions/${exConcId}/proof`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${alice.token}`, 'Content-Type': 'image/png' },
    body: pngConc
  })
  const [compConc, buyConc] = await Promise.all([
    apiJson('POST', `/executions/${exConcId}/complete`, { token: alice.token, body: {} }),
    apiJson('POST', `/rewards/${remainingItem.id}/purchase`, { token: alice.token })
  ])
  assert.equal(compConc.status, 200)
  assert.equal(buyConc.status, 201)
  const expectedBal = 100 + 15 - remainingItem.priceCoin
  assert.equal(
    (await apiJson('GET', '/gamification/me', { token: alice.token })).data.data.coinBalance,
    expectedBal,
    'Concurrent reward credit and Shop debit must not lose updates'
  )

  // Scenario 9 + 10 + 13: Inventory persistence, slot-exclusive Equip (HEAD replaces HEAD, keeps FACE), Unequip
  const invRes = await apiJson('GET', '/inventory', { token: alice.token })
  assert.equal(invRes.status, 200)
  const inv = invRes.data.data
  assert.equal(inv.length, 4)
  const invHeadband = inv.find((i) => i.rewardItem.code === 'sports_headband')
  const invCap = inv.find((i) => i.rewardItem.code === 'student_cap')
  const invGlasses = inv.find((i) => i.rewardItem.code === 'student_glasses')

  assert.equal((await apiJson('POST', `/inventory/${invHeadband.id}/equip`, { token: alice.token })).status, 200)
  assert.equal((await apiJson('POST', `/inventory/${invGlasses.id}/equip`, { token: alice.token })).status, 200)
  // Equipping cap in HEAD must replace headband in HEAD, while keeping glasses in FACE!
  assert.equal((await apiJson('POST', `/inventory/${invCap.id}/equip`, { token: alice.token })).status, 200)

  const invEquipped = (await apiJson('GET', '/inventory?isEquipped=true', { token: alice.token })).data.data
  const equippedCodes = invEquipped.map((i) => i.rewardItem.code).sort()
  assert.deepEqual(equippedCodes, ['student_cap', 'student_glasses'])

  // Scenario 11 & 12: Reject unowned cosmetic & reject invalid equipment slot via PUT /inventory/loadout
  const unownedLoadout = await apiJson('PUT', '/inventory/loadout', {
    token: alice.token,
    body: { slots: { BODY: 'tet_ao_dai' } }
  })
  assert.equal(unownedLoadout.status, 403)
  assert.equal(unownedLoadout.data.error.code, 'ITEM_NOT_OWNED')

  const invalidSlot = await apiJson('PUT', '/inventory/loadout', {
    token: alice.token,
    body: { slots: { INVALID_WING_SLOT: 'student_cap' } }
  })
  assert.equal(invalidSlot.status, 400)
  assert.equal(invalidSlot.data.error.code, 'INVALID_EQUIPMENT_SLOT')

  const slotMismatch = await apiJson('PUT', '/inventory/loadout', {
    token: alice.token,
    body: { slots: { FACE: 'student_cap' } }
  })
  assert.equal(slotMismatch.status, 400)
  assert.equal(slotMismatch.data.error.code, 'SLOT_MISMATCH')

  // Unequip glasses
  assert.equal((await apiJson('POST', `/inventory/${invGlasses.id}/unequip`, { token: alice.token })).status, 200)
  assert.equal((await apiJson('POST', `/inventory/${invGlasses.id}/unequip`, { token: alice.token })).status, 400)

  // Scenario 14: Cross-account inventory isolation & Friend Profile allowlist
  assert.equal((await apiJson('POST', `/inventory/${invCap.id}/equip`, { token: bob.token })).status, 404)
  assert.equal((await apiJson('GET', '/inventory', { token: bob.token })).data.data.length, 0)
  const friendProf = await apiJson('GET', `/friends/${alice.id}/profile`, { token: bob.token })
  assert.equal(friendProf.status, 200)
  assert.equal(friendProf.data.data.equippedCosmetics.bySlot.HEAD, 'student_cap')
  assert.equal(friendProf.data.data.coinBalance, undefined, 'Friend Profile must NEVER expose Coin balance')
  assert.equal(friendProf.data.data.inventory, undefined, 'Friend Profile must NEVER expose full inventory')

  // Scenario 15: Purchase history integrity
  const histRes = await apiJson('GET', '/rewards/history', { token: alice.token })
  assert.equal(histRes.status, 200)
  const shopDebits = histRes.data.data.items.filter((t) => t.sourceType === 'COSMETIC_PURCHASE')
  assert.equal(shopDebits.length, 4)
  assert.ok(shopDebits.every((t) => t.transactionType === 'SPENT' && t.amount < 0))

  // Scenario 16, 17, 18: Real Achievements evaluated from completed activities, awarded at most once, historical rewards unchanged
  const balBeforeAch = (await apiJson('GET', '/gamification/me', { token: alice.token })).data.data.coinBalance
  const xpBeforeAch = (await apiJson('GET', '/gamification/me', { token: alice.token })).data.data.totalXp
  const achRes1 = await apiJson('GET', '/achievements/me', { token: alice.token })
  assert.equal(achRes1.status, 200)
  const firstTaskAch = achRes1.data.data.find((a) => a.code === 'FIRST_TASK_COMPLETED')
  const stylistAch = achRes1.data.data.find((a) => a.code === 'FOX_STYLIST_1')
  const goalAch = achRes1.data.data.find((a) => a.code === 'QUEST_VOYAGER_1')
  assert.equal(firstTaskAch.isUnlocked, true)
  assert.ok(firstTaskAch.unlockedAt)
  assert.equal(stylistAch.isUnlocked, true)
  assert.equal(goalAch.isUnlocked, false)

  // Calling GET /achievements/me again must NOT alter unlockedAt or grant extra rewards
  const achRes2 = await apiJson('GET', '/achievements/me', { token: alice.token })
  assert.equal(achRes2.data.data.find((a) => a.code === 'FIRST_TASK_COMPLETED').unlockedAt, firstTaskAch.unlockedAt)
  assert.equal((await apiJson('GET', '/gamification/me', { token: alice.token })).data.data.coinBalance, balBeforeAch)
  assert.equal((await apiJson('GET', '/gamification/me', { token: alice.token })).data.data.totalXp, xpBeforeAch)

  // =========================================================================
  // MERGE-04A-UAT-R1: Chat Frames, Chat Backgrounds, Atomic Multi-Item Checkout
  // =========================================================================
  const db3 = await openVerifiedTestDatabase()
  try {
    await db3.query('UPDATE "UserGamification" SET "coinBalance" = 500 WHERE "userId" = $1', [alice.id])
  } finally {
    await db3.end()
  }

  // Atomic multi-item checkout: Chat Background (120) + Chat Frame (110) = 230 Coin (client totalPrice=1 ignored!)
  const checkoutKey = `chk-${randomUUID()}`
  const chk1 = await apiJson('POST', '/rewards/checkout', {
    token: alice.token,
    headers: { 'x-idempotency-key': checkoutKey },
    body: { itemIds: ['p2-chat-bg-meadow', 'p2-chat-bubble-teal'], totalPrice: 1 }
  })
  assert.equal(chk1.status, 201)
  assert.equal(chk1.data.data.totalCharged, 230)
  assert.equal(chk1.data.data.newBalance, 270)
  assert.equal(chk1.data.data.inventoryItems.length, 2)

  // Idempotent replay of same checkout key -> 200, no double charge
  const chkReplay = await apiJson('POST', '/rewards/checkout', {
    token: alice.token,
    headers: { 'x-idempotency-key': checkoutKey },
    body: { itemIds: ['p2-chat-bg-meadow', 'p2-chat-bubble-teal'] }
  })
  assert.equal(chkReplay.status, 200)
  assert.equal(chkReplay.data.data.idempotentReplay, true)
  assert.equal(chkReplay.data.data.newBalance, 270)

  // Atomic all-or-nothing rollback: 1 unowned item (140) + 1 already-owned item -> 409, ZERO Coin debited!
  const chkPartialFail = await apiJson('POST', '/rewards/checkout', {
    token: alice.token,
    body: { itemIds: ['p2-chat-bg-starlight', 'p2-chat-bg-meadow'] }
  })
  assert.equal(chkPartialFail.status, 409)
  assert.equal((await apiJson('GET', '/gamification/me', { token: alice.token })).data.data.coinBalance, 270)

  // Equip Chat Background & Chat Frame cleanly without disturbing Fox HEAD slot (student_cap)
  const invAll = (await apiJson('GET', '/inventory', { token: alice.token })).data.data
  const invChatBg = invAll.find((i) => i.rewardItem.code === 'p2-chat-bg-meadow')
  const invChatFrame = invAll.find((i) => i.rewardItem.code === 'p2-chat-bubble-teal')
  assert.ok(invChatBg && invChatFrame)
  assert.equal((await apiJson('POST', `/inventory/${invChatBg.id}/equip`, { token: alice.token })).status, 200)
  assert.equal((await apiJson('POST', `/inventory/${invChatFrame.id}/equip`, { token: alice.token })).status, 200)

  const eqAfterPersonalize = (await apiJson('GET', '/inventory?isEquipped=true', { token: alice.token })).data.data
  const eqSlots = Object.fromEntries(eqAfterPersonalize.map((i) => [i.equipSlot, i.rewardItem.code]))
  assert.equal(eqSlots.HEAD, 'student_cap', 'Equipping chat personalization must not unequip Fox HEAD slot')
  assert.equal(eqSlots.CHAT_BACKGROUND, 'p2-chat-bg-meadow')
  assert.equal(eqSlots.CHAT_FRAME, 'p2-chat-bubble-teal')

  // Cross-account isolation: Bob cannot equip Alice's chat background
  assert.equal((await apiJson('POST', `/inventory/${invChatBg.id}/equip`, { token: bob.token })).status, 404)
})
