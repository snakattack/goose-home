import { existsSync } from 'node:fs'
import { defineConfig } from '@playwright/test'

const host = '127.0.0.1'
const port = 5184
const baseURL = `http://${host}:${port}`

export default defineConfig({
  testDir: './tests',
  timeout: 90000,
  expect: { timeout: 15000 },
  workers: 1,
  use: {
    baseURL,
    screenshot: 'only-on-failure',
    launchOptions: {
      executablePath:
        process.env.CHROME_PATH ||
        (existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined),
      args: ['--enable-unsafe-swiftshader'],
    },
  },
  webServer: {
    command: `npm run build && npm run portable && npm run preview -- --host ${host} --port ${port} --strictPort`,
    wait: { stdout: /Local/ },
    reuseExistingServer: false,
  },
})
