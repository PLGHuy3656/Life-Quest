import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import sharp from 'sharp'
import { testApiBase } from './liveIsolation.mjs'

export const photoFixture = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACAAAAAQCAIAAAD4YuoOAAAAHklEQVR4nGMQ8XhAU8QwasGoBaMWjFowasGDIWABAJ42eB/8YYTCAAAAAElFTkSuQmCC', 'base64')

/**
 * Generates a deterministic 64x64 high-contrast patterned PNG seeded by `seed`.
 * Same seed -> identical bytes; different seeds -> visually distinct patterns with high pHash Hamming distance.
 */
export async function makeSeededPng(seed, { width = 64, height = 64 } = {}) {
  const digest = createHash('sha256').update(String(seed)).digest()
  const raw = Buffer.alloc(width * height * 3)
  const blockW = Math.max(1, Math.floor(width / 8))
  const blockH = Math.max(1, Math.floor(height / 8))
  for (let y = 0; y < height; y += 1) {
    const by = Math.min(7, Math.floor(y / blockH))
    for (let x = 0; x < width; x += 1) {
      const bx = Math.min(7, Math.floor(x / blockW))
      const cellIdx = by * 8 + bx
      const byte = digest[cellIdx % digest.length]
      const bit = (byte >> (cellIdx % 8)) & 1
      const offset = (y * width + x) * 3
      const base = bit ? 225 : 28
      raw[offset] = (base + ((digest[(cellIdx + 1) % 32] % 30) - 15) + 256) % 256
      raw[offset + 1] = (base + ((digest[(cellIdx + 7) % 32] % 30) - 15) + 256) % 256
      raw[offset + 2] = (base + ((digest[(cellIdx + 13) % 32] % 30) - 15) + 256) % 256
    }
  }
  return await sharp(raw, { raw: { width, height, channels: 3 } }).png().toBuffer()
}

export async function attachPhoto(executionId, token, customBytes = null, mime = 'image/png') {
  const body = customBytes ?? await makeSeededPng(executionId)
  const response = await fetch(`${testApiBase()}/media/executions/${executionId}/proof`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': mime },
    body
  })
  assert.equal(response.status, 200, await response.clone().text())
  return (await response.json()).data
}
