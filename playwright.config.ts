import { defineConfig, devices } from '@playwright/test'

// Chromium only: the other engines refuse to start with these.
const launchOptions = { args: ['--enable-unsafe-swiftshader', '--mute-audio'] }

// Runs against the finished build, served the way GitHub Pages serves it.
export default defineConfig({
  testDir: 'tests/browser',
  fullyParallel: true,
  workers: 3,
  timeout: 45_000,
  forbidOnly: Boolean(process.env.CI),
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: 'http://localhost:4173',
  },
  projects: [
    {
      name: 'laptop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, launchOptions },
    },
    { name: 'phone', use: { ...devices['Pixel 7'], launchOptions } },
    // The page and its controls in the other engines. The full run stays on the two above.
    { name: 'firefox', use: { ...devices['Desktop Firefox'] }, grep: /@every-engine/ },
    { name: 'safari', use: { ...devices['iPhone 15'] }, grep: /@every-engine/ },
  ],
  webServer: {
    command: 'node scripts/serve.mjs',
    port: 4173,
    reuseExistingServer: !process.env.CI,
  },
})
