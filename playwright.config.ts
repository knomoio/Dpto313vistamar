import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  testMatch: '*.spec.ts',
  timeout: 90000,
  expect: { timeout: 15000 },
  use: {
    baseURL: 'http://127.0.0.1:5176',
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
    viewport: { width: 375, height: 780 },
  },
  webServer: {
    command: 'npm run dev -- --host 127.0.0.1 --port 5176 --strictPort',
    env: { VITE_USE_EMULATORS: 'true', GITHUB_REPOSITORY: '', VITE_REPO: '' },
    url: 'http://127.0.0.1:5176',
  },
})
