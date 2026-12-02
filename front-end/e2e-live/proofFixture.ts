import { createHash } from 'node:crypto'
import { deflateSync } from 'node:zlib'
import { expect, type Page } from '@playwright/test'
import { liveApiBase } from './isolation'

const CRC_TABLE = new Uint32Array(256).map((_, n) => {
  let c = n
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1)
  }
  return c >>> 0
})

function crc32(buf: Buffer): number {
  let c = 0xffffffff
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8)
  }
  return (c ^ 0xffffffff) >>> 0
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length, 0)
  const typeBuf = Buffer.from(type, 'ascii')
  const crcBuf = Buffer.alloc(4)
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0)
  return Buffer.concat([len, typeBuf, data, crcBuf])
}

/**
 * Pure-Node deterministic patterned PNG generator (64x64 RGB) for live E2E tests.
 * Distinct seeds produce visually distinct images with high pHash Hamming distance.
 */
export function makeUniquePngBuffer(seed: string, width = 32, height = 32, brightnessDelta = 0): Buffer {
  const digest = createHash('sha256').update(seed).digest()
  const blockW = Math.max(1, Math.floor(width / 8))
  const blockH = Math.max(1, Math.floor(height / 8))
  const stride = 1 + width * 3
  const raw = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * stride
    raw[rowStart] = 0 // filter type 0
    const by = Math.min(7, Math.floor(y / blockH))
    for (let x = 0; x < width; x += 1) {
      const bx = Math.min(7, Math.floor(x / blockW))
      const cell = by * 8 + bx
      const bit = (digest[cell % 32] >> (cell % 8)) & 1
      const base = bit ? 215 : 35
      const clamp = (v: number) => Math.max(0, Math.min(255, v + brightnessDelta))
      const px = rowStart + 1 + x * 3
      raw[px] = clamp(base + ((digest[(cell + 1) % 32] % 24) - 12))
      raw[px + 1] = clamp(base + ((digest[(cell + 5) % 32] % 24) - 12))
      raw[px + 2] = clamp(base + ((digest[(cell + 11) % 32] % 24) - 12))
    }
  }

  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(width, 0)
  ihdr.writeUInt32BE(height, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 2 // color type RGB
  ihdr[10] = 0
  ihdr[11] = 0
  ihdr[12] = 0

  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw)),
    pngChunk('IEND', Buffer.alloc(0))
  ])
}

let uiPhotoSeq = 0

export const photoFile = {
  name: 'synthetic-proof.png',
  mimeType: 'image/png',
  buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACAAAAAQCAIAAAD4YuoOAAAAHklEQVR4nGMQ8XhAU8QwasGoBaMWjFowasGDIWABAJ42eB/8YYTCAAAAAElFTkSuQmCC', 'base64'),
}

export function makeUniquePhotoFile(seed?: string) {
  uiPhotoSeq += 1
  const actualSeed = seed ?? `e2e-live-${Date.now()}-${uiPhotoSeq}`
  return {
    name: `proof-${uiPhotoSeq}.png`,
    mimeType: 'image/png',
    buffer: makeUniquePngBuffer(actualSeed),
  }
}

export async function uploadProofViaApi(executionId: string, token: string, customBuffer?: Buffer) {
  const body = customBuffer ?? makeUniquePngBuffer(`api-${executionId}`)
  const result = await fetch(`${liveApiBase()}/media/executions/${executionId}/proof`, {
    method: 'PUT',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'image/png' },
    body,
  })
  expect(result.status, await result.text()).toBe(200)
}

export async function attachTaskPhotoViaUi(page: Page, customFile?: { name: string; mimeType: string; buffer: Buffer }) {
  const complete = page.getByTestId('detail-complete-execution-btn')
  await expect(complete).toBeDisabled()
  await page.getByTestId('proof-photo-input').setInputFiles(customFile ?? makeUniquePhotoFile())
  await expect(complete).toBeDisabled()
  await page.getByTestId('proof-photo-submit').click()
  await expect(page.getByRole('img', { name: 'Ảnh minh chứng đã lưu' })).toBeVisible()
  await expect(complete).toBeEnabled()
}
