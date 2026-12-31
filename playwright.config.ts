import { defineConfig, devices } from "@playwright/test";

const port = 4180;

/** Runs against the built files, served the way GitHub Pages serves them. */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0,
  // The CI machine draws the scene without a graphics card.
  timeout: process.env.CI ? 180_000 : 45_000,
  expect: { timeout: process.env.CI ? 30_000 : 10_000 },
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: {
    baseURL: `http://localhost:${port}`,
    launchOptions: { args: ["--mute-audio", ...(process.env.CI ? [] : ["--enable-gpu"])] },
    channel: process.env.CI ? undefined : "chrome",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "laptop", use: { viewport: { width: 1440, height: 900 } } },
    { name: "phone", use: { ...devices["Pixel 7"], viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: "node e2e/pages-server.mjs",
    env: { PORT: String(port) },
    port,
    reuseExistingServer: false,
  },
});
