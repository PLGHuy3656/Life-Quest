import assert from 'node:assert/strict'
import http from 'node:http'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { openVerifiedTestDatabase, testApiBase } from '../support/liveIsolation.mjs'

const API = testApiBase()
const SERVICE_TOKEN = process.env.NOTIFICATION_V2_SERVICE_TOKEN || 'int01e_test_service_token_32chars_min'

async function api(path, { method = 'GET', token, headers = {}, body } = {}) {
  const reqHeaders = { ...headers }
  if (token) reqHeaders.Authorization = `Bearer ${token}`
  if (body !== undefined) reqHeaders['Content-Type'] = 'application/json'
  const res = await fetch(`${API}${path}`, {
    method,
    headers: reqHeaders,
    body: body !== undefined ? JSON.stringify(body) : undefined
  })
  const json = await res.json().catch(() => null)
  return { status: res.status, json }
}

async function registerAndLogin(prefix) {
  const suffix = `${Date.now()}_${Math.floor(Math.random() * 10000)}`
  const user = {
    username: `${prefix}_${suffix}`,
    email: `${prefix}_${suffix}@qa.example.com`,
    password: 'Password123!'
  }
  const reg = await api('/auth/register', { method: 'POST', body: user })
  assert.equal(reg.status, 201)
  const login = await api('/auth/login', {
    method: 'POST',
    body: { email: user.email, password: user.password }
  })
  assert.equal(login.status, 200)
  return {
    id: login.json.data.user.id,
    token: login.json.data.accessToken,
    username: user.username
  }
}

test('INT-01E: Transactional Outbox, Concurrency Claims, Lease Recovery, Retry/Backoff, DLQ Replay, Notification V2 Auth/Idempotency & ACL Revalidation', async () => {
  const db = await openVerifiedTestDatabase()
  const { outboxRepository } = await import('../../build/src/modules/outbox/outboxRepository.js')
  const { publishPendingBatchOnce } = await import('../../build/src/modules/outbox/outboxPublisher.js')

  try {
    const alice = await registerAndLogin('e_alice')
    const bob = await registerAndLogin('e_bob')

    // 1. Service-token security: reject missing token, reject end-user JWT!
    const noAuth = await api('/internal/notifications/v2/diagnostics')
    assert.equal(noAuth.status, 401)
    const userJwtAttempt = await api('/internal/notifications/v2/diagnostics', { token: alice.token })
    assert.equal(userJwtAttempt.status, 401)
    const wrongSvcTok = await api('/internal/notifications/v2/diagnostics', {
      headers: { 'x-lifequest-service-token': 'wrong_token_value_123456' }
    })
    assert.equal(wrongSvcTok.status, 401)
    const validDiag = await api('/internal/notifications/v2/diagnostics', {
      headers: { 'x-lifequest-service-token': SERVICE_TOKEN }
    })
    assert.equal(validDiag.status, 200)
    assert.equal(typeof validDiag.json.data.outbox.counts.PENDING, 'number')

    // 2. Real domain commit creates OutboxEvent when OUTBOX_V2_ENABLED=true (even when NiFi is stopped!)
    // And rolled-back transaction MUST NOT leave an OutboxEvent
    const rolledKey = `rollback_test:${randomUUID()}`
    await assert.rejects(async () => {
      const prismaMod = await import('../../build/src/config/database.js')
      await prismaMod.default.$transaction(async (tx) => {
        await outboxRepository.enqueueOutboxEvent(tx, {
          eventType: 'friend.request',
          actorId: alice.id,
          audienceUserIds: [bob.id],
          resourceType: 'FRIENDSHIP',
          resourceId: randomUUID(),
          idempotencyKey: rolledKey,
          payload: { requesterId: alice.id }
        })
        throw new Error('SIMULATED_TX_ROLLBACK')
      })
    }, /SIMULATED_TX_ROLLBACK/)
    const rolledCount = await db.query('SELECT count(*)::int AS c FROM "OutboxEvent" WHERE "idempotencyKey" = $1', [rolledKey])
    assert.equal(rolledCount.rows[0].c, 0, 'Rolled-back transaction must NOT commit OutboxEvent')

    // 3. Real friend request while NiFi is NOT running -> business op succeeds, OutboxEvent committed, zero V1 duplicate!
    const frRes = await api('/friend-requests', {
      method: 'POST',
      token: alice.token,
      body: { receiverId: bob.id }
    })
    assert.equal(frRes.status, 201)
    const friendshipId = frRes.json.data.id

    const outboxRows = await db.query(
      'SELECT * FROM "OutboxEvent" WHERE "eventType" = $1 AND "resourceId" = $2',
      ['friend.request', friendshipId]
    )
    assert.equal(outboxRows.rows.length, 1, 'Expected exactly 1 OutboxEvent for friend request')
    const outboxEv = outboxRows.rows[0]
    assert.equal(outboxEv.status, 'PENDING')

    // Verify V1 listener did NOT create a duplicate notification while OUTBOX_V2_ENABLED=true
    const preNotif = await db.query(
      'SELECT count(*)::int AS c FROM "Notification" WHERE "userId" = $1 AND "type" = $2',
      [bob.id, 'friend.request']
    )
    assert.equal(preNotif.rows[0].c, 0, 'V1 listener must not duplicate V2 migrated event')

    // 4. Concurrent publishers claim safely via FOR UPDATE SKIP LOCKED (no double claim!)
    const [claimA, claimB] = await Promise.all([
      outboxRepository.claimPendingBatch({ workerId: 'worker-A', batchSize: 10, leaseMs: 1000 }),
      outboxRepository.claimPendingBatch({ workerId: 'worker-B', batchSize: 10, leaseMs: 1000 })
    ])
    const claimedIdsA = new Set(claimA.map((r) => r.id))
    const claimedIdsB = new Set(claimB.map((r) => r.id))
    for (const id of claimedIdsA) {
      assert.equal(claimedIdsB.has(id), false, 'Concurrent publishers must never claim the same event')
    }
    assert.equal(claimedIdsA.has(outboxEv.id) || claimedIdsB.has(outboxEv.id), true)

    // 5. Expired claim lease recovery
    await db.query(
      'UPDATE "OutboxEvent" SET "leaseExpiresAt" = NOW() - INTERVAL \'5 seconds\' WHERE "id" = $1',
      [outboxEv.id]
    )
    const recovered = await outboxRepository.recoverExpiredClaims(new Date())
    assert.ok(recovered >= 1, 'Expired claim must be recovered to PENDING')

    // 6. Temporary network failure & HTTP 429 retry with stable eventId, then 202 acceptance
    let serverMode = '503'
    const receivedEventIds = []
    const mockNiFi = http.createServer((req, res) => {
      let body = ''
      req.on('data', (c) => { body += c })
      req.on('end', () => {
        const parsed = JSON.parse(body || '{}')
        receivedEventIds.push(parsed.eventId)
        if (serverMode === '503') {
          res.writeHead(503, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'downstream unavailable' }))
        } else if (serverMode === '429') {
          res.writeHead(429, { 'Retry-After': '1', 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ error: 'rate limited' }))
        } else {
          res.writeHead(202, { 'Content-Type': 'application/json' })
          res.end(JSON.stringify({ accepted: true }))
        }
      })
    })
    await new Promise((r) => mockNiFi.listen(0, '127.0.0.1', r))
    const mockPort = mockNiFi.address().port
    const mockUrl = `http://127.0.0.1:${mockPort}/events/v1`

    try {
      // Attempt 1: 503 -> scheduled retry
      const r1 = await publishPendingBatchOnce({ ingressUrl: mockUrl, batchSize: 10 })
      assert.ok(r1.retried >= 1)

      // Force nextAttemptAt immediate for deterministic test
      await db.query('UPDATE "OutboxEvent" SET "nextAttemptAt" = NOW() - INTERVAL \'1 second\' WHERE "id" = $1', [outboxEv.id])
      serverMode = '429'
      const r2 = await publishPendingBatchOnce({ ingressUrl: mockUrl, batchSize: 10 })
      assert.ok(r2.retried >= 1)

      // Force nextAttemptAt immediate -> 202 durable custody accepted
      await db.query('UPDATE "OutboxEvent" SET "nextAttemptAt" = NOW() - INTERVAL \'1 second\' WHERE "id" = $1', [outboxEv.id])
      serverMode = '202'
      const r3 = await publishPendingBatchOnce({ ingressUrl: mockUrl, batchSize: 10 })
      assert.ok(r3.delivered >= 1)

      // Stable eventId across all 3 attempts!
      const matchingIds = receivedEventIds.filter((id) => id === outboxEv.id)
      assert.equal(matchingIds.length, 3, 'Stable eventId must be preserved across retries')
    } finally {
      mockNiFi.close()
    }

    // 7. Notification V2 ingest: schema validation, unsupported version rejection, idempotency (duplicate replay -> 0 duplicates!)
    const badSchema = await api('/internal/notifications/v2/ingest', {
      method: 'POST',
      headers: { 'x-lifequest-service-token': SERVICE_TOKEN },
      body: { eventId: 'short', eventType: 'friend.request', schemaVersion: 1, audienceUserIds: [bob.id] }
    })
    assert.equal(badSchema.status, 400)

    const badVersion = await api('/internal/notifications/v2/ingest', {
      method: 'POST',
      headers: { 'x-lifequest-service-token': SERVICE_TOKEN },
      body: { eventId: outboxEv.id, eventType: 'friend.request', schemaVersion: 99, audienceUserIds: [bob.id] }
    })
    assert.equal(badVersion.status, 422)

    const validEnvelope = {
      eventId: outboxEv.id,
      eventType: 'friend.request',
      schemaVersion: 1,
      occurredAt: new Date().toISOString(),
      actorId: alice.id,
      audienceUserIds: [bob.id],
      resourceType: 'FRIENDSHIP',
      resourceId: friendshipId,
      idempotencyKey: outboxEv.idempotencyKey,
      privacyClass: 'INTERNAL_MINIMAL',
      payload: { requesterId: alice.id, requesterName: alice.username, friendshipId }
    }

    const ingest1 = await api('/internal/notifications/v2/ingest', {
      method: 'POST',
      headers: { 'x-lifequest-service-token': SERVICE_TOKEN },
      body: validEnvelope
    })
    assert.equal(ingest1.status, 200)
    assert.equal(ingest1.json.data.materializedCount, 1)
    assert.equal(ingest1.json.data.duplicateCount, 0)

    // Duplicate replay -> idempotent, zero duplicate Notification!
    const ingest2 = await api('/internal/notifications/v2/ingest', {
      method: 'POST',
      headers: { 'x-lifequest-service-token': SERVICE_TOKEN },
      body: validEnvelope
    })
    assert.equal(ingest2.status, 200)
    assert.equal(ingest2.json.data.materializedCount, 0)
    assert.equal(ingest2.json.data.duplicateCount, 1)
    assert.equal(ingest2.json.data.idempotentDuplicate, true)

    // Verify Bob receives exactly 1 V2 notification via REST
    const bobNotifs = await api('/notifications', { token: bob.token })
    assert.equal(bobNotifs.status, 200)
    const notifList = Array.isArray(bobNotifs.json.data)
      ? bobNotifs.json.data
      : (bobNotifs.json.data?.notifications ?? bobNotifs.json.data?.items ?? bobNotifs.json.notifications ?? [])
    const matching = notifList.filter((n) => n.eventId === outboxEv.id)
    assert.equal(matching.length, 1)
    assert.equal(matching[0].deliveryVersion, 'V2')

    // 8. Live ACL re-validation: blocked user MUST NOT receive notification!
    const carol = await registerAndLogin('e_carol')
    await api(`/friends/${carol.id}/block`, { method: 'POST', token: alice.token })
    const blockedEvId = randomUUID()
    const blockedIngest = await api('/internal/notifications/v2/ingest', {
      method: 'POST',
      headers: { 'x-lifequest-service-token': SERVICE_TOKEN },
      body: {
        eventId: blockedEvId,
        eventType: 'social.poke',
        schemaVersion: 1,
        actorId: alice.id,
        audienceUserIds: [carol.id],
        resourceType: 'POKE',
        resourceId: randomUUID(),
        payload: { senderId: alice.id }
      }
    })
    assert.equal(blockedIngest.status, 200)
    assert.equal(blockedIngest.json.data.materializedCount, 0)
    assert.equal(blockedIngest.json.data.suppressedCount, 1)

    // 9. DLQ persistence & controlled replay preserves original eventId and zero secrets
    const dlqEv = await outboxRepository.enqueueOutboxEvent(null, {
      eventType: 'achievement.unlocked',
      actorId: alice.id,
      audienceUserIds: [alice.id],
      resourceType: 'ACHIEVEMENT',
      resourceId: 'FIRST_TASK_COMPLETED',
      idempotencyKey: `dlq_test:${randomUUID()}`,
      payload: { achievementName: 'Bước chân đầu tiên', token: 'SHOULD_BE_STRIPPED', password: 'SECRET' }
    })
    await outboxRepository.moveToDeadLetter(dlqEv, {
      failureCategory: 'MAX_RETRIES_EXCEEDED',
      lastErrorCode: 'HTTP_503',
      lastErrorMessage: 'Exhausted retries'
    })
    const dlqList = await api('/internal/notifications/v2/dlq', {
      headers: { 'x-lifequest-service-token': SERVICE_TOKEN }
    })
    assert.equal(dlqList.status, 200)
    const foundDlq = dlqList.json.data.items.find((d) => d.eventId === dlqEv.id)
    assert.ok(foundDlq)
    const dlqJson = JSON.stringify(foundDlq)
    assert.equal(dlqJson.includes('SHOULD_BE_STRIPPED'), false, 'Secrets must never enter DLQ')
    assert.equal(dlqJson.includes('SECRET'), false)

    const replayRes = await api(`/internal/notifications/v2/dlq/${dlqEv.id}/replay`, {
      method: 'POST',
      headers: { 'x-lifequest-service-token': SERVICE_TOKEN }
    })
    assert.equal(replayRes.status, 200)
    assert.equal(replayRes.json.data.eventId, dlqEv.id)
    assert.equal(replayRes.json.data.replayCount, 1)
    const replayedRow = await db.query('SELECT status FROM "OutboxEvent" WHERE id = $1', [dlqEv.id])
    assert.equal(replayedRow.rows[0].status, 'PENDING')
  } finally {
    await db.end()
  }
})
