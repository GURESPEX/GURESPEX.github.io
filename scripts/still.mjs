// Photographs the running scene for the pictures that stand in for it:
// the first paint, visitors without WebGL, and shared links.
// Run it after `pnpm build` when the scene or the first screen changes, then build again.
import { writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { serve } from './serve.mjs'

const out = (path) => fileURLToPath(new URL(`../public/${path}`, import.meta.url))
const server = await serve(0)
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })

async function open(width, height) {
  const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' })
  await page.goto(`http://127.0.0.1:${server.address().port}/`)
  await page.waitForSelector('.scene[data-ready]', { state: 'attached' })
  await page.waitForTimeout(500)
  return page
}

/** One picture pixel for each scene pixel, so the browser can scale it up again. */
async function still(file, width, height, pixel) {
  const page = await open(width, height)
  await page.addStyleTag({ content: 'body > :not(.scene) { visibility: hidden !important }' })
  const shot = (await page.screenshot()).toString('base64')
  const small = await page.evaluate(
    async ([data, w, h]) => {
      const image = new Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const context = canvas.getContext('2d')
      context.imageSmoothingEnabled = false
      context.drawImage(image, 0, 0, w, h)
      return canvas.toDataURL('image/png').split(',')[1]
    },
    [shot, width / pixel, height / pixel],
  )
  await writeFile(out(file), Buffer.from(small, 'base64'))
}

try {
  await Promise.all([
    still('world/still-wide.png', 1440, 900, 3),
    still('world/still-tall.png', 390, 844, 2),
    still('world/still-short.png', 360, 640, 1),
    still('world/still-tablet.png', 819, 1179, 3),
    still('world/still-square.png', 1024, 768, 2),
    (async () => {
      const page = await open(1200, 630)
      await page.addStyleTag({
        content:
          '.bar, .actions, .facts, .lead { display: none !important } .hero { min-height: 100vh }',
      })
      await page.waitForTimeout(300)
      await page.screenshot({ path: out('share.png') })
    })(),
  ])
} finally {
  await browser.close()
  server.close()
}
