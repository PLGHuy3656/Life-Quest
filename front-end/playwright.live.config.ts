import { defineConfig } from '@playwright/test'
import { liveApiBase } from './e2e-live/isolation'

const apiOrigin = new URL(liveApiBase()).origin

export default defineConfig({
  testDir: './e2e-live',
  globalSetup: './e2e-live/globalSetup.ts',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: 'list',
  use: {
    baseURL: 'http://127.0.0.1:5175',
    viewport: { width: 1280, height: 900 },
    trace: 'off',
    serviceWorkers: 'block'
  },
  webServer: {
    command: 'npx vite --port 5175 --host 127.0.0.1 --strictPort',
    url: 'http://127.0.0.1:5175/login',
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      ...process.env,
      VITE_DATA_MODE: 'live',
      VITE_API_BASE_URL: '/api/v1',
      VITE_DEV_PROXY_TARGET: apiOrigin
    }
  }
})
