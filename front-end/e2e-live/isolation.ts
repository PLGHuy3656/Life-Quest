import { execFileSync } from 'node:child_process'

const helper = new URL('../../backend/tests/support/liveIsolation.mjs', import.meta.url).href

export function liveApiBase(): string {
  return execFileSync(process.execPath, [
    '--input-type=module', '-e',
    'const { testApiBase } = await import(process.argv[1]); console.log(testApiBase())',
    helper
  ], { encoding: 'utf8', timeout: 10_000 }).trim()
}

export async function verifyLiveIsolation(): Promise<void> {
  execFileSync(process.execPath, [
    '--input-type=module', '-e',
    'const { assertLiveIsolation } = await import(process.argv[1]); await assertLiveIsolation()',
    helper
  ], { timeout: 10_000 })
}

import { test as base } from '@playwright/test'

export const liveTest = base.extend<{ networkIsolation: void }>({
  networkIsolation: [async ({ context, baseURL }, use) => {
    const allowedOrigin = new URL(baseURL!).origin
    const deniedOrigins = new Set<string>()
    await context.route('**/*', async (route) => {
      const url = new URL(route.request().url())
      if (url.origin === 'https://fonts.googleapis.com' && route.request().method() === 'GET' && route.request().resourceType() === 'stylesheet') {
        await route.fulfill({ status: 200, contentType: 'text/css', body: '' })
        return
      }
      if (url.origin !== allowedOrigin && (url.protocol === 'http:' || url.protocol === 'https:')) {
        deniedOrigins.add(url.origin)
        await route.abort('blockedbyclient')
        return
      }
      await route.continue()
    })
    await use()
    if (deniedOrigins.size) throw new Error('Unexpected live browser origins: ' + [...deniedOrigins].join(', '))
  }, { auto: true }]
})
