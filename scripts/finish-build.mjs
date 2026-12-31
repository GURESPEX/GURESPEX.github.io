// After `vp build`: puts the 404 page where GitHub Pages looks for it, and prints /cv to a PDF.
import { readFile, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { serve } from './serve.mjs'

const out = (path) => fileURLToPath(new URL(`../dist/client/${path}`, import.meta.url))

// It is served for any address, which the router would not match to the page it was built as.
// One text and one link need no script, so it ships without any.
const lost = await readFile(out('404/index.html'), 'utf8')
await writeFile(
  out('404.html'),
  lost.replace(/<script\b[^>]*>.*?<\/script>|<link rel="modulepreload"[^>]*>/gs, ''),
)
await rm(out('404'), { recursive: true })

const server = await serve(0)
const browser = await chromium.launch()
try {
  const page = await browser.newPage()
  await page.goto(`http://127.0.0.1:${server.address().port}/cv/`, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  const pdf = await page.pdf({
    path: out('Natthanan-Thongchomphu-CV.pdf'),
    preferCSSPageSize: true,
    printBackground: true,
    tagged: true,
  })
  const pages = pdf.toString('latin1').match(/\/Type \/Page\b/g)?.length
  if (pages !== 1) throw new Error(`The CV must fit one A4 page, and it takes ${pages}`)
} finally {
  await browser.close()
  server.close()
}
console.log('404.html and the PDF are in dist/client')
