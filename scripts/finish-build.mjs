// After `vp build`: puts the 404 page where GitHub Pages looks for it, and prints /cv to a PDF.
import { copyFile, rm } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { serve } from './serve.mjs'

const out = (path) => fileURLToPath(new URL(`../dist/client/${path}`, import.meta.url))

await copyFile(out('404/index.html'), out('404.html'))
await rm(out('404'), { recursive: true })

const server = await serve(0)
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  await page.goto(`http://127.0.0.1:${server.address().port}/cv/`, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  await page.pdf({
    path: out('Natthanan-Thongchomphu-CV.pdf'),
    preferCSSPageSize: true,
    printBackground: true,
    tagged: true,
  })
} finally {
  await browser.close()
  server.close()
}
console.log('404.html and the PDF are in dist/client')
