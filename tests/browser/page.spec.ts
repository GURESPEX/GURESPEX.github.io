import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { education, focus, jobs, method, person, projects, skills } from '../../src/data/cv'

const sceneReady = (page: Page) =>
  page.waitForSelector('.scene[data-ready]', { state: 'attached', timeout: 30_000 })

/** Opened here, the page skips the job that arrives on the first screen, so the floor is empty. */
const FLOOR = '/#method'

const facts = [
  person.name,
  person.role,
  person.summary,
  ...method.map((step) => step.text),
  ...focus.flatMap((item) => [item.name, item.text, item.proof]),
  ...jobs.flatMap((job) => [job.title, job.company, `${job.from} to ${job.to}`, ...job.points]),
  ...projects.flatMap((project) => [project.name, project.text, project.stack.join(', ')]),
  ...skills.flatMap((group) => [group.name, group.items.join(', ')]),
  education.school,
  education.degree,
  education.honors,
  education.gpa,
]

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('the whole CV is in the page, with a still picture behind it', async ({ page }) => {
    await page.goto('/')
    const text = (await page.locator('main').innerText()).replace(/\s+/g, ' ')
    for (const fact of facts) expect(text).toContain(fact)
    await expect(page.locator('.still')).toBeVisible()
    await expect(page.locator('.still')).toHaveJSProperty('complete', true)
    await expect(page.getByRole('button', { name: 'Copy address' })).toBeHidden()
  })
})

test('without WebGL the page works and keeps the still picture', async ({ page }) => {
  const errors: Array<string> = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.goto('/')
  await page.waitForTimeout(2500)
  await expect(page.locator('.still')).toBeVisible()
  await expect(page.locator('.scene canvas')).toHaveCount(0)
  await expect(page.locator('.button-job')).toBeHidden()
  expect(errors).toEqual([])
})

test('says who, what and how to make contact before any scrolling @every-engine', async ({
  page,
}) => {
  await page.goto('/')
  const height = page.viewportSize()!.height
  for (const item of [
    page.getByRole('heading', { level: 1 }),
    page.getByText(person.role, { exact: true }),
    page.locator('.hero').getByRole('link', { name: 'Email me' }),
    page.locator('.hero').getByRole('link', { name: 'CV as PDF' }),
    page.getByText(person.job, { exact: true }),
  ]) {
    const box = (await item.boundingBox())!
    expect(box.y + box.height).toBeLessThanOrEqual(height)
  }
})

test('a job given to the agents ships only after a review @every-engine', async ({
  page,
  browserName,
}) => {
  await page.goto(FLOOR)
  const webgl = await page.evaluate(() =>
    Boolean(document.createElement('canvas').getContext('webgl2')),
  )
  test.skip(browserName !== 'chromium' && !webgl, 'This machine gives this engine no WebGL')
  await sceneReady(page)
  const status = page.locator('.floor')
  await status.scrollIntoViewIfNeeded()
  await page.getByRole('button', { name: 'Give the agents a job' }).click()
  await expect(status.locator('.agent dd')).not.toHaveText('0')
  await expect(status.locator('.human dd')).toHaveText('1', { timeout: 20_000 })
  await expect(page.getByTestId('shipped')).toHaveText('0')
  await expect(status.getByRole('status')).toHaveText('Approved. It is on its way out.')
  await expect(page.getByTestId('shipped')).toHaveText('1', { timeout: 20_000 })
  await expect(status.getByRole('status')).toHaveText('Shipped, 1 so far.')
  await expect(status.locator('.human dd')).toHaveText('0')
})

test('the first screen shows a job arrive, be read and ship, again and again', async ({ page }) => {
  await page.goto('/')
  await sceneReady(page)
  const caption = page.locator('.caption')
  for (const count of ['1', '2']) {
    for (const words of ['Agent works', 'I review', 'It ships'])
      await expect(caption).toHaveText(words, { timeout: 20_000 })
    await expect(page.getByTestId('shipped')).toHaveText(count, { timeout: 20_000 })
    await expect(caption).toBeHidden()
  }
})

test('the floor starts empty, and the first job on it is the one the visitor gives', async ({
  page,
}) => {
  await page.goto('/')
  await sceneReady(page)
  await expect(page.locator('.caption')).toHaveText('I review', { timeout: 20_000 })
  await page
    .locator('.window')
    .evaluate((element) => element.scrollIntoView({ block: 'center', behavior: 'instant' }))
  const counts = page.locator('.floor dd')
  await expect(counts).toHaveText(['0', '0', '0'])
  await expect(page.locator('html')).toHaveAttribute('data-picture', 'method')
  const size = page.viewportSize()!
  await page.mouse.click(size.width * 0.45, size.height * 0.42)
  await expect(counts).toHaveText(['1', '0', '0'])
  await expect(counts).toHaveText(['0', '0', '1'], { timeout: 20_000 })
})

test('with very large text on a small phone the header scrolls away', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 })
  await page.goto('/')
  const bottom = async () =>
    page.evaluate(() => {
      window.scrollTo({ top: 900, behavior: 'instant' })
      return document.querySelector('.bar')!.getBoundingClientRect().bottom
    })
  expect(await bottom()).toBeGreaterThan(40)
  await page.addStyleTag({ content: 'html { font-size: 200% }' })
  expect(await bottom()).toBeLessThanOrEqual(0)
})

test('a click on the floor drops a job there', async ({ page }) => {
  await page.goto(FLOOR)
  await sceneReady(page)
  await page.locator('.window').evaluate((element) => {
    window.scrollTo({
      top: element.getBoundingClientRect().top + scrollY - 56,
      behavior: 'instant',
    })
  })
  await page.waitForTimeout(700)
  const size = page.viewportSize()!
  const total = async () =>
    (await page.locator('.floor dd').allInnerTexts()).reduce((sum, value) => sum + Number(value), 0)
  const before = await total()
  for (const x of [0.4, 0.5, 0.6]) await page.mouse.click(size.width * x, size.height * 0.45)
  expect(await total()).toBeGreaterThanOrEqual(before + 3)
})

test('a full floor says so', async ({ page }) => {
  await page.goto(FLOOR)
  await sceneReady(page)
  const button = page.getByRole('button', { name: 'Give the agents a job' })
  for (let i = 0; i < 8; i++) await button.click({ delay: 0 })
  await expect(page.locator('.floor [role=status]')).toContainText('Six jobs are open')
})

test('the camera cuts through a dissolve', async ({ page }) => {
  await page.goto('/')
  await sceneReady(page)
  const seen = await page.evaluate(async () => {
    let shown = false
    const watch = new MutationObserver(() => (shown ||= Boolean(document.querySelector('.cover'))))
    watch.observe(document.querySelector('.scene')!, { childList: true, subtree: true })
    document.getElementById('projects')!.scrollIntoView({ behavior: 'instant' })
    await new Promise((done) => setTimeout(done, 2500))
    return { shown, left: document.querySelectorAll('.cover').length }
  })
  expect(seen).toEqual({ shown: true, left: 0 })
})

test('the scene can be paused and resumed', async ({ page }) => {
  await page.goto(FLOOR)
  await sceneReady(page)
  await page.getByRole('button', { name: 'Give the agents a job' }).click()
  await page.locator('.button-pause').click()
  await page.waitForTimeout(600)
  await page.addStyleTag({ content: 'body > :not(.scene) { visibility: hidden }' })
  const first = await page.locator('.scene').screenshot()
  await page.waitForTimeout(1200)
  expect(first.equals(await page.locator('.scene').screenshot())).toBe(true)
  await page.locator('.button-pause').dispatchEvent('click')
  await page.waitForTimeout(1500)
  expect(first.equals(await page.locator('.scene').screenshot())).toBe(false)

  // A job given to a paused scene starts it again, so it can be seen.
  await page.locator('.button-pause').dispatchEvent('click')
  await expect(page.locator('.button-pause')).toHaveAttribute('aria-label', 'Resume the scene')
  await page.locator('.button-job').dispatchEvent('click')
  await expect(page.locator('.button-pause')).toHaveAttribute('aria-label', 'Pause the scene')
})

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })

  test('the floor is framed again as the page scrolls', async ({ page }) => {
    await page.goto('/')
    await sceneReady(page)
    const goal = await page.evaluate(() => {
      const bottom = document.querySelector('.button-job')!.getBoundingClientRect().bottom
      return bottom - innerHeight * 0.85
    })
    const picture = async () => {
      // Until two in a row are the same: a busy machine draws late.
      let last = await page.locator('.scene').screenshot()
      for (;;) {
        await page.waitForTimeout(500)
        const next = await page.locator('.scene').screenshot()
        if (next.equals(last)) return next
        last = next
      }
    }
    const hide = '.bar, main { visibility: hidden !important }'
    const go = (top: number) => page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), top)
    await page.addStyleTag({ content: hide })
    for (let top = 0; top < goal; top += 60) await go(top)
    await go(goal)
    const scrolled = await picture()
    // One jump to the same place has to show the same picture.
    await go(0)
    await go(goal)
    expect(scrolled.equals(await picture())).toBe(true)
    await go(goal - 150)
    expect(scrolled.equals(await picture())).toBe(false)
  })

  test('nothing moves on its own, and a job still goes through review', async ({ page }) => {
    await page.goto('/')
    await sceneReady(page)
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0)
    const picture = () => page.locator('.scene').screenshot()
    await page.addStyleTag({ content: 'body > :not(.scene) { visibility: hidden }' })
    const first = await picture()
    await page.waitForTimeout(1500)
    expect(first.equals(await picture())).toBe(true)
    await page.getByText('Give the agents a job').dispatchEvent('click')
    await expect(page.locator('.human dd')).toHaveText('1')
    // The review keeps its full time, so it can be seen.
    await page.waitForTimeout(1500)
    await expect(page.getByTestId('shipped')).toHaveText('0')
    await expect(page.getByTestId('shipped')).toHaveText('1', { timeout: 15_000 })
  })
})

test('the scene comes back after the graphics card was taken away', async ({ page }) => {
  await page.goto('/')
  await sceneReady(page)
  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('.scene canvas')!
    canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext()
  })
  await expect(page.locator('.scene canvas')).toHaveCount(0)
  await expect(page.locator('.button-job')).toBeHidden()
  await sceneReady(page)
  await expect(page.locator('.button-job')).toBeVisible()
})

test('a job given during a review is shown on the floor', async ({ page }) => {
  await page.goto(FLOOR)
  await sceneReady(page)
  await page.locator('.button-job').click()
  await expect(page.locator('.human dd')).toHaveText('1', { timeout: 20_000 })
  await page.waitForTimeout(1200)
  // The close shot. Two clicks beside him.
  const box = (await page.locator('.window').boundingBox())!
  await page.mouse.click(12, box.y + box.height / 2)
  await expect(page.locator('.agent dd')).toHaveText('1')
  await page.locator('.button-job').click()
  await expect(page.locator('.agent dd')).toHaveText('2')
  // Never two in review, however many wait.
  let most = 0
  const shipped = page.getByTestId('shipped')
  while ((await shipped.textContent()) !== '2') {
    most = Math.max(most, Number(await page.locator('.human dd').textContent()))
    await page.waitForTimeout(100)
  }
  expect(most).toBe(1)
})

test('the front page prints as a few pages of text', async ({ page }) => {
  await page.goto('/')
  // The caption is on the page only while a job is on its way.
  await expect(page.locator('.caption')).toBeVisible({ timeout: 20_000 })
  await page.emulateMedia({ media: 'print' })
  for (const screen of ['.scene', '.bar', '.floor', '.caption', '.actions >> nth=0'])
    await expect(page.locator(screen)).toBeHidden()
  await expect(page.getByRole('heading', { name: 'Experience' })).toBeVisible()
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1')
  expect(pdf.match(/\/Type \/Page\b/g)!.length).toBeLessThanOrEqual(4)
  await expect(page.locator('.on-paper')).toContainText(person.email)
})

test('the header is one row and the name two lines, on phones held sideways', async ({ page }) => {
  await page.goto('/')
  for (const [width, height] of [
    [568, 320],
    [812, 375],
    [844, 390],
    [852, 393],
    [897, 420],
    [1024, 768],
  ] as const) {
    await page.setViewportSize({ width, height })
    const size = await page.evaluate(() => ({
      bar: document.querySelector<HTMLElement>('.bar')!.offsetHeight,
      lines: [...document.querySelectorAll('h1 span')].map((line) => {
        const style = getComputedStyle(line)
        return Math.round(line.getBoundingClientRect().height / parseFloat(style.lineHeight))
      }),
    }))
    expect(size.bar, `header at ${width}`).toBeLessThanOrEqual(56)
    expect(size.lines, `name at ${width}`).toEqual([1, 1])
  }
})

test('every section is one click away, from the row or from the menu @every-engine', async ({
  page,
}) => {
  await page.goto('/')
  const menu = page.getByRole('button', { name: 'Menu' })
  const links = page.getByRole('navigation', { name: 'Sections' })
  const phone = await menu.isVisible()
  await expect(links).toBeVisible({ visible: !phone })
  if (phone) await menu.click()
  await links.getByRole('link', { name: 'Projects' }).click()
  await expect(page.getByRole('heading', { name: 'Projects', exact: true })).toBeInViewport()
  await expect(links).toBeVisible({ visible: !phone })
})

test('has no accessibility violations', async ({ page }) => {
  await page.goto('/')
  await page.waitForTimeout(900)
  const menu = page.getByRole('button', { name: 'Menu' })
  if (await menu.isVisible()) await menu.click()
  const { violations } = await new AxeBuilder({ page }).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(' ')}`)).toEqual([])
})

test('every control can be reached with the keyboard, and the first one skips to the CV', async ({
  page,
}) => {
  await page.goto('/')
  await sceneReady(page)
  await page.keyboard.press('Tab')
  await expect(page.locator('.skip')).toBeFocused()
  await expect(page.locator('.skip')).toBeInViewport()
  const total = await page.locator('a:visible, button:visible').count()
  const reached = new Set<string>()
  for (let i = 0; i < total; i++) {
    reached.add(
      await page.evaluate(
        () =>
          document.activeElement!.outerHTML.slice(0, 200) +
          document.activeElement!.getBoundingClientRect().top,
      ),
    )
    await page.keyboard.press('Tab')
  }
  expect(reached.size).toBe(total)
})

test('nothing sticks out sideways, from 320 to 1920, and with 200% text @every-engine', async ({
  page,
}) => {
  await page.goto('/')
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
  const sizes = [
    [320, 568],
    [480, 320],
    [568, 320],
    [360, 740],
    [430, 932],
    [768, 1024],
    [844, 390],
    [1024, 768],
    [1280, 720],
    [1920, 1080],
    [1440, 900],
  ] as const
  for (const text of ['100%', '200%']) {
    await page.addStyleTag({ content: `html { font-size: ${text} }` })
    for (const [width, height] of sizes) {
      await page.setViewportSize({ width, height })
      expect(await overflow(), `${width} wide, ${text} text`).toBeLessThanOrEqual(0)
    }
  }
})

test('no label runs into its text and no heading breaks a word, with 200% text either', async ({
  page,
}) => {
  await page.goto('/')
  for (const text of ['100%', '150%', '200%']) {
    await page.addStyleTag({ content: `html { font-size: ${text} }` })
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [667, 375],
      [844, 390],
      [932, 430],
      [768, 1024],
      [1024, 768],
      [1280, 800],
      [1440, 900],
      [1920, 1080],
    ] as const) {
      await page.setViewportSize({ width, height })
      const wrong = await page.evaluate(() => {
        const box = (node: Element) => {
          const range = document.createRange()
          range.selectNodeContents(node)
          return range.getBoundingClientRect()
        }
        const labels = [...document.querySelectorAll('.skills dt, .focus dt')].filter((label) => {
          const [a, b] = [box(label), box(label.nextElementSibling!)]
          return a.right > b.left && a.bottom > b.top + 1
        })
        const lines = [...document.querySelectorAll('h1 span, h2')].filter(
          (line) =>
            line.getBoundingClientRect().height >
            parseFloat(getComputedStyle(line).lineHeight) * 1.5,
        )
        return [...labels, ...lines].map((node) => node.textContent)
      })
      expect(wrong, `${width} wide, ${text} text`).toEqual([])
    }
  }
})

test('the caption never covers the name, with 200% text either', async ({ page }) => {
  await page.goto('/')
  await sceneReady(page)
  await expect(page.locator('.caption')).toBeVisible({ timeout: 20_000 })
  const meet = () =>
    page.evaluate(() => {
      const [a, b] = ['.caption', '.hero-text'].map((name) =>
        document.querySelector(name)!.getBoundingClientRect(),
      )
      return a!.left < b!.right && b!.left < a!.right && a!.top < b!.bottom && b!.top < a!.bottom
    })
  // The words change while the sizes are tried, so they are held.
  await page.getByRole('button', { name: 'Pause the scene' }).first().dispatchEvent('click')
  for (const text of ['100%', '200%']) {
    await page.addStyleTag({ content: `html { font-size: ${text} }` })
    for (const [width, height] of [
      [320, 568],
      [360, 640],
      [390, 844],
      [844, 390],
      [1024, 768],
      [1440, 900],
    ] as const) {
      await page.setViewportSize({ width, height })
      expect(await meet(), `${width} wide, ${text} text`).toBe(false)
    }
  }
})

test('the address can be copied, and a refused copy says what to do', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await page.waitForTimeout(500)
  await page.getByRole('button', { name: 'Copy address' }).click()
  await expect(page.getByText('The address is on your clipboard.')).toBeVisible()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(person.email)

  await page.reload()
  await page.waitForTimeout(500)
  await page.evaluate(() => {
    navigator.clipboard.writeText = () => Promise.reject(new Error('refused'))
  })
  await page.getByRole('button', { name: 'Copy address' }).click()
  await expect(page.getByText('copy it by hand')).toBeVisible()
  await expect(page.locator('.address')).toContainText(person.email)
})

test('links, the PDF, the share picture and the 404 page are all there', async ({
  page,
  request,
}) => {
  await page.goto('/')
  const hrefs = await page
    .locator('a')
    .evaluateAll((all) => all.map((a) => a.getAttribute('href')!))
  for (const href of new Set(hrefs)) {
    if (href.startsWith('#')) await expect(page.locator(href)).toHaveCount(1)
    else if (href.startsWith('/')) expect((await request.get(href)).status(), href).toBe(200)
    else expect([`mailto:${person.email}`, person.linkedin, person.github]).toContain(href)
  }
  const pdf = await request.get('/Natthanan-Thongchomphu-CV.pdf')
  expect((await pdf.body()).subarray(0, 5).toString()).toBe('%PDF-')

  const share = await page.locator('meta[property="og:image"]').getAttribute('content')
  expect((await request.get(new URL(share!).pathname)).headers()['content-type']).toBe('image/png')
  await expect(page).toHaveTitle(`${person.name}, ${person.role}`)

  const errors: Array<string> = []
  page.on('pageerror', (error) => errors.push(error.message))
  const lost = await page.goto('/no-such-page')
  expect(lost!.status()).toBe(404)
  await expect(page.getByRole('link', { name: 'Open the CV' })).toBeVisible()
  expect(errors).toEqual([])
})
