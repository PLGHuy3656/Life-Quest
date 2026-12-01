import assert from 'node:assert/strict'
import { before, test } from 'node:test'
import { randomUUID } from 'node:crypto'
import { assertLiveIsolation, testApiBase } from '../support/liveIsolation.mjs'
import { attachPhoto, photoFixture } from '../support/proofFixture.mjs'

before(assertLiveIsolation)

async function request(method, path, token, body, type = 'application/json') {
  const response = await fetch(testApiBase() + path, {
    method,
    headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), 'Content-Type': type },
    body: body instanceof Buffer || body === undefined ? body : JSON.stringify(body)
  })
  const mime = response.headers.get('Content-Type') ?? ''
  const payload = mime.includes('json') ? await response.json() : await response.arrayBuffer()
  return { status: response.status, data: payload.data, error: payload.error, headers: response.headers, payload }
}

async function account() {
  const username = `media_${randomUUID().replace(/-/g, '').slice(0, 10)}`
  const login = { email: `${username}@example.com`, password: 'MediaQaPassword123!' }
  assert.equal((await request('POST', '/auth/register', null, { username, ...login })).status, 201)
  const result = await request('POST', '/auth/login', null, login)
  assert.equal(result.status, 200)
  return result.data.accessToken
}

const mediaPath = (url) => url.slice('/api/v1'.length)

test('private avatar bytes require authorized retrieval and replacement preserves old profile on error', async () => {
  const owner = await account()
  const stranger = await account()
  const result = await request('PUT', '/media/avatar', owner, photoFixture, 'image/png')
  assert.equal(result.status, 200)
  const { avatarUrl } = result.data
  assert.equal((await request('GET', mediaPath(avatarUrl))).status, 401)
  assert.equal((await request('GET', mediaPath(avatarUrl), stranger)).status, 404)
  const image = await request('GET', mediaPath(avatarUrl), owner)
  assert.equal(image.status, 200)
  assert.equal(image.headers.get('cache-control'), 'private, no-store')
  assert.equal(image.headers.get('content-type'), 'image/jpeg')
  assert.deepEqual([...new Uint8Array(image.payload).slice(0, 2)], [255, 216])
  assert.equal((await request('PUT', '/media/avatar', owner, photoFixture, 'image/jpeg')).status, 422)
  assert.equal((await request('PUT', '/media/avatar', owner, Buffer.from('broken'), 'image/png')).status, 422)
  assert.equal((await request('GET', '/users/me', owner)).data.profile.avatarUrl, avatarUrl)
  assert.equal((await request('DELETE', '/media/avatar', owner)).status, 200)
  assert.equal((await request('GET', mediaPath(avatarUrl), owner)).status, 404)
})

test('execution photo is mandatory with NONE, private, idempotent and bound to one Task', async () => {
  const owner = await account()
  const stranger = await account()
  const create = await request('POST', '/quests', owner, { title: 'Test private image', proofRequirement: 'NONE' })
  assert.equal(create.status, 201)
  const execution = await request('POST', '/executions', owner, { questId: create.data.id, startImmediately: true })
  assert.equal(execution.status, 201)
  const id = execution.data.id
  const missing = await request('POST', `/executions/${id}/complete`, owner)
  assert.equal(missing.status, 400)
  assert.equal(missing.error.code, 'PROOF_REQUIRED')
  assert.equal((await request('PUT', `/media/executions/${id}/proof`, stranger, photoFixture, 'image/png')).status, 404)
  const photo = await attachPhoto(id, owner)
  assert.equal((await attachPhoto(id, owner)).mediaId, photo.mediaId)
  assert.equal((await request('GET', mediaPath(photo.url), stranger)).status, 404)
  const outcomes = await Promise.all([1, 2].map(() => request('POST', `/executions/${id}/complete`, owner)))
  assert.deepEqual(outcomes.map((response) => response.status).sort(), [200, 409])
  const second = await request('POST', '/quests', owner, { title: 'Independent Task' })
  const next = await request('POST', '/executions', owner, { questId: second.data.id, startImmediately: true })
  assert.equal((await request('POST', `/executions/${next.data.id}/proofs`, owner, { mediaId: photo.mediaId })).status, 400)
  assert.equal((await request('POST', `/executions/${next.data.id}/complete`, owner)).error.code, 'PROOF_REQUIRED')
})
