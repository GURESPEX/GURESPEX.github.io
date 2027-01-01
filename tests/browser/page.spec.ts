import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import {
  education,
  jobs,
  method,
  person,
  projects,
  site,
  skills,
  workflow,
} from '../../src/data/cv'

const sceneReady = (page: Page) =>
  page.waitForSelector('.scene[data-ready]', { state: 'attached', timeout: 30_000 })

const STOPS = [
  'hero',
  'job-0',
  'job-1',
  'job-2',
  'job-3',
  'method',
  'projects',
  'skills',
  'education',
  'contact',
]
const PHONE = { width: 390, height: 844 }
const isBand = (page: Page) => page.viewportSize()!.width < 600

const facts = [
  person.name,
  person.role,
  person.job,
  person.summary,
  workflow.lead,
  workflow.playbook,
  ...method.flatMap((step) => [step.name, step.tool, step.text]),
  ...jobs.flatMap((job) => [job.title, job.company, `${job.from} to ${job.to}`, ...job.points]),
  ...projects.flatMap((project) => [project.name, project.text, project.stack.join(', ')]),
  ...skills.flatMap((group) => [group.name, ...group.items]),
  education.school,
  education.degree,
  education.honors,
  education.gpa,
  ...education.courses,
]

/** Goes to a share of a stop's own stretch of the page, without the smooth part. */
async function goTo(page: Page, stop: string, share = 0.5) {
  await page.evaluate(
    ([id, t]) => {
      const box = document.querySelector(`[data-stop="${id}"]`)!.getBoundingClientRect()
      const scene = document.querySelector('.scene')!.getBoundingClientRect()
      const top = scene.height < innerHeight - 1 ? scene.height : 0
      const room = innerHeight - top - document.querySelector('.route')!.clientHeight
      const from = box.top + scrollY - top - room * 0.24
      const to = box.bottom + scrollY - top - room * 0.76
      window.scrollTo({ top: from + Number(t) * (to - from), behavior: 'instant' })
    },
    [stop, share] as const,
  )
  await page.waitForTimeout(150)
}

const here = (page: Page) => page.locator('.track [aria-current]')

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('the whole CV is in the page, in the order recruiters read, with a still picture', async ({
    page,
  }) => {
    await page.goto('/')
    const text = (await page.locator('main').innerText()).replace(/\s+/g, ' ')
    for (const fact of facts) expect(text).toContain(fact)
    await expect(page.locator('main h2')).toHaveText([
      'Experience',
      'How I work',
      'Projects',
      'Skills',
      'Education',
      'Contact',
    ])
    await expect(page.locator('.still')).toBeVisible()
    await expect(page.locator('.still')).toHaveJSProperty('complete', true)
    await expect(page.getByRole('button', { name: 'Copy address' })).toBeHidden()
    await expect(page.getByRole('button', { name: 'Send a job' })).toBeHidden()
  })
})

test('without WebGL the page works, keeps the still picture and stays short', async ({ page }) => {
  const errors: Array<string> = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    HTMLCanvasElement.prototype.getContext = () => null
  })
  await page.goto('/')
  await page.waitForTimeout(2500)
  await expect(page.locator('.still')).toBeVisible()
  await expect(page.locator('.scene canvas')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Send a job' })).toBeHidden()
  await expect(page.locator('html')).not.toHaveAttribute('data-walk')
  await page.locator('#skills').scrollIntoViewIfNeeded()
  await expect(here(page)).toContainText('Skills')
  expect(errors).toEqual([])
})

test('the first picture stays until the hall is drawn', async ({ page }) => {
  // The models never come, so this is what a slow connection shows.
  await page.route('**/world/*.pack', () => {})
  await page.goto('/')
  await expect(page.locator('.scene canvas')).toBeAttached()
  await expect(page.locator('.scene canvas')).toBeHidden()
  await expect(page.locator('.still')).toBeVisible()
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
    page.getByText(`${person.job}, since ${jobs[0]!.from}`),
    page.getByText(`Before: co-op at Techcons Biz, ${jobs[1]!.from} to ${jobs[1]!.to}`),
  ]) {
    const box = (await item.boundingBox())!
    expect(box.y + box.height).toBeLessThanOrEqual(height)
  }
})

for (const [name, size] of [
  ['a laptop', { width: 1440, height: 900 }],
  ['a small laptop', { width: 1280, height: 640 }],
  ['a phone', PHONE],
] as const) {
  test(`on ${name} the timeline names every stop, and its robot only rides forward`, async ({
    page,
  }) => {
    await page.setViewportSize(size)
    await page.goto('/')
    await sceneReady(page)
    let last = -1
    for (const [k, stop] of STOPS.entries()) {
      await goTo(page, stop)
      await expect(here(page)).toHaveAttribute('href', `#${stop}`)
      const at = await page.evaluate(
        () =>
          parseFloat(document.querySelector<HTMLElement>('.ride')!.style.transform.slice(11)) / 100,
      )
      expect(at).toBeGreaterThan(last)
      expect(Math.abs(at - k / 9)).toBeLessThan(0.05)
      last = at
    }
  })

  test(`on ${name} a milestone takes the visitor there`, async ({ page }) => {
    await page.setViewportSize(size)
    await page.goto('/')
    await sceneReady(page)
    for (const stop of ['skills', 'job-2', 'contact', 'hero']) {
      if (isBand(page)) await page.locator('.here').click()
      await page.locator(`.track a[href="#${stop}"]`).click()
      await expect(here(page)).toHaveAttribute('href', `#${stop}`, { timeout: 8000 })
      await expect(page.locator(`#${stop} :is(h1, h2, h3)`).first()).toBeInViewport()
    }
  })
}

test('the timeline does not carry the name of the owner', async ({ page }) => {
  await page.goto('/')
  const text = await page.getByRole('navigation').innerText()
  for (const part of person.name.split(' ')) expect(text).not.toContain(part)
})

test('what the owner took out is gone from the page, the printed CV and the data about them', async ({
  request,
}) => {
  for (const path of ['/', '/cv']) {
    const html = (await (await request.get(path)).text()).toLowerCase()
    expect(html).not.toContain('forward deployed')
    expect(html).not.toContain('automation')
  }
})

test('a line of a job lights its thing in the hall, and the thing lights its line', async ({
  page,
}) => {
  await page.goto('/')
  await sceneReady(page)
  await goTo(page, 'job-0', 0.1)
  const lines = page.locator('#job-0 .line')
  await expect(lines.nth(0)).toHaveAttribute('data-lit')
  await expect(page.locator('.spot')).toHaveText('Approval screen')

  // From the page to the hall.
  await lines.nth(1).hover()
  await expect(lines.nth(1)).toHaveAttribute('data-lit')
  await expect(lines.nth(0)).not.toHaveAttribute('data-lit')
  await expect(page.locator('.spot')).toHaveText('Module shelf')

  // From the hall to the page. The label hangs just over its thing.
  await page.mouse.move(5, 5)
  await expect(page.locator('.spot')).toHaveText('Approval screen')
  await page.waitForTimeout(1500)
  await lines.nth(1).hover()
  await expect(page.locator('.spot')).toHaveText('Module shelf')
  const label = (await page.locator('.spot').boundingBox())!
  const below = isBand(page) ? 30 : 90
  await page.mouse.move(label.x + label.width / 2, label.y + label.height + below)
  await expect(lines.nth(1)).toHaveAttribute('data-lit')
  await page.mouse.click(label.x + label.width / 2, label.y + label.height + below)
  await page.mouse.move(5, 5)
  await expect(lines.nth(1)).toHaveAttribute('data-lit')
  await expect(page.locator('.spot')).toHaveText('Module shelf')
})

test('scrolling through a job goes through its lines one by one', async ({ page }) => {
  await page.goto('/')
  await sceneReady(page)
  for (const [k, share] of [0.1, 0.4, 0.6, 0.9].entries()) {
    await goTo(page, 'job-0', share)
    await expect(page.locator('#job-0 [data-lit]')).toHaveText(jobs[0]!.points[k]!)
  }
})

test('the visitor sends a job, and nothing ships before it is signed off @every-engine', async ({
  page,
  browserName,
}) => {
  test.setTimeout(90_000)
  await page.goto('/')
  const webgl = await page.evaluate(() =>
    Boolean(document.createElement('canvas').getContext('webgl2')),
  )
  test.skip(browserName !== 'chromium' && !webgl, 'This machine gives this engine no WebGL')
  await sceneReady(page)
  await goTo(page, 'method', 0.3)
  const news = page.locator('#method').getByRole('status')
  const sign = page.getByRole('button', { name: 'Sign it off' })
  await page.getByRole('button', { name: 'Send a job' }).click()
  await expect(news).toHaveText(/Your job has joined the line|The line is full/)
  await expect(sign).toHaveAttribute('aria-disabled', 'false', { timeout: 45_000 })
  await sign.click()
  // The evidence and the stamp are on screen, whatever step the visitor was reading.
  await expect(page.locator('.proof')).toBeInViewport()
  await expect(page.locator('.proof strong')).toBeVisible()
  await expect(news).toHaveText(/^Signed off\. \d+ shipped so far\.$/)
})

test('every robot says what it is doing, over its head and in the list', async ({ page }) => {
  await page.goto('/')
  await sceneReady(page)
  await goTo(page, 'method', 0.3)
  await expect(page.locator('.tag:visible').first()).toBeVisible()
  const list = page.locator('.steps .now')
  const seen = new Set<string>()
  for (let k = 0; k < 30; k++) {
    for (const word of await list.allInnerTexts()) seen.add(word)
    await page.waitForTimeout(150)
  }
  expect(seen.size).toBeGreaterThan(3)
  const [tag, word] = await page.evaluate(() => [
    document.querySelector('.tag')!.textContent,
    document.querySelector('.steps .now')!.textContent,
  ])
  expect(tag).toBe(`${method[0]!.name}: ${word}`)
})

test('pause holds the whole scene still, and resume starts it again', async ({ page }) => {
  await page.goto('/')
  await sceneReady(page)
  await goTo(page, 'method', 0.3)
  await page.waitForTimeout(3500)
  await page.getByRole('button', { name: 'Pause the scene' }).click()
  await page.mouse.move(5, 5)
  await page.waitForTimeout(600)
  const shot = () => page.locator('.scene canvas').screenshot()
  const first = await shot()
  await page.waitForTimeout(900)
  expect(first.equals(await shot())).toBe(true)
  await page.getByRole('button', { name: 'Resume the scene' }).click()
  await page.waitForTimeout(900)
  expect(first.equals(await shot())).toBe(false)
})

test('the wheel is smoothed, and the keyboard still scrolls the page', async ({ page }) => {
  await page.goto('/')
  await sceneReady(page)
  await expect(page.locator('html')).toHaveClass(/lenis/)
  await page.mouse.move(400, 400)
  await page.mouse.wheel(0, 600)
  await page.waitForTimeout(60)
  const early = await page.evaluate(() => scrollY)
  await page.waitForTimeout(1400)
  expect(early).toBeLessThan(await page.evaluate(() => scrollY))
  // The phone of the tests divides the turn of a wheel by its pixel density.
  const turn = 600 / (await page.evaluate(() => devicePixelRatio))
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(turn * 0.9)
  await page.keyboard.press('End')
  await expect(here(page)).toHaveAttribute('href', '#contact')
  await page.keyboard.press('Home')
  await expect(here(page)).toHaveAttribute('href', '#hero')
})

test.describe('with reduced motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } })

  test('nothing glides and nothing moves by itself, and every stop still works', async ({
    page,
  }) => {
    await page.goto('/')
    await sceneReady(page)
    await expect(page.locator('html')).not.toHaveClass(/lenis/)
    if (isBand(page)) await page.locator('button.here').click()
    await page.locator('.track a[href="#method"]').click()
    await expect(here(page)).toHaveAttribute('href', '#method')
    await page.waitForTimeout(500)
    const shot = () => page.locator('.scene canvas').screenshot()
    const first = await shot()
    await page.waitForTimeout(900)
    expect(first.equals(await shot())).toBe(true)
    await expect(page.locator('#method h2')).toBeInViewport()
  })

  test('a job can still be sent and signed off', async ({ page }) => {
    await page.goto('/')
    await sceneReady(page)
    if (isBand(page)) await page.locator('button.here').click()
    await page.locator('.track a[href="#method"]').click()
    const sign = page.getByRole('button', { name: 'Sign it off' })
    const news = page.locator('#method [role="status"]')
    for (let shipped = 1; shipped < 4; shipped++) {
      await page.getByRole('button', { name: 'Send a job' }).click()
      await expect(sign).toHaveAttribute('aria-disabled', 'false')
      await sign.click()
      await expect(news).toContainText('shipped so far')
      await expect(sign).toHaveAttribute('aria-disabled', 'true')
      // On a phone the desk is further down the page, and the page comes back to the button.
      await expect(sign).toBeInViewport()
    }
  })
})

test('the whole way works from the keyboard', async ({ page }) => {
  await page.goto('/')
  await sceneReady(page)
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Skip to the CV' })).toBeFocused()
  const jump = page.locator('.track a[href="#projects"]')
  for (let k = 0; k < 12; k++) {
    await page.keyboard.press('Tab')
    if (await jump.evaluate((node) => node === document.activeElement)) break
  }
  await expect(jump).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(here(page)).toHaveAttribute('href', '#projects', { timeout: 8000 })
  const pin = page.getByRole('button', { name: 'Show in the workshop: Shabu POS' })
  await pin.focus()
  await page.keyboard.press('Enter')
  await expect(page.locator('#projects .line').nth(1)).toHaveAttribute('data-lit')
})

test('what has the focus is never hidden behind the rail or the band', async ({ page }) => {
  for (const size of [{ width: 1440, height: 900 }, PHONE, { width: 844, height: 390 }]) {
    await page.setViewportSize(size)
    await page.goto('/')
    await sceneReady(page)
    const hidden: Array<string> = []
    const count = await page.locator('main :is(a, button):visible').count()
    await page.locator('.hero .button').first().focus()
    for (let k = 1; k < count; k++) {
      await page.keyboard.press('Tab')
      const wrong = await page.evaluate(() => {
        const node = document.activeElement!
        if (!node.closest('main')) return ''
        const box = node.getBoundingClientRect()
        const at = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
        return at?.closest('.route, .scene') || box.top < 0 || box.bottom > innerHeight
          ? (node.getAttribute('aria-label') ?? node.textContent ?? '?')
          : ''
      })
      if (wrong) hidden.push(wrong)
    }
    expect(hidden, `${size.width} wide`).toEqual([])
  }
})

test('the scene comes back after the graphics card was taken away', async ({ page }) => {
  await page.goto('/')
  await sceneReady(page)
  await page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('.scene canvas')!
    canvas.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext()
  })
  await expect(page.locator('.still')).toBeVisible()
  await expect(page.locator('.scene')).toHaveAttribute('data-ready', { timeout: 20_000 })
})

for (const path of ['/', '/cv', '/404']) {
  test(`no accessibility faults on ${path}`, async ({ page }) => {
    for (const size of [{ width: 1440, height: 900 }, PHONE]) {
      await page.setViewportSize(size)
      await page.goto(path)
      if (path === '/') await sceneReady(page)
      await page.waitForTimeout(700)
      const { violations } = await new AxeBuilder({ page }).analyze()
      expect(violations.map((one) => [one.id, one.nodes[0]?.html])).toEqual([])
    }
  })
}

test('touch targets on a phone are large enough', async ({ page }) => {
  await page.setViewportSize(PHONE)
  await page.goto('/')
  await sceneReady(page)
  const small = await page
    .locator('.button, .here, .tools > *, .links a, .more a')
    .evaluateAll((all) =>
      all
        .filter((node) => node.getClientRects().length)
        .map((node) => [node.textContent, node.getBoundingClientRect()] as const)
        .filter(([, box]) => box.height < 44 || box.width < 44)
        .map(([text]) => text),
    )
  expect(small).toEqual([])
})

const SIZES = [
  [320, 568],
  [480, 320],
  [568, 320],
  [360, 740],
  [390, 844],
  [430, 932],
  [768, 1024],
  [844, 390],
  [1024, 768],
  [1280, 720],
  [1440, 900],
  [1920, 1080],
] as const

test('no size scrolls sideways or breaks a name, with 200% text either', async ({ page }) => {
  test.setTimeout(60_000)
  await page.goto('/')
  await page.waitForTimeout(600)
  for (const text of ['100%', '200%']) {
    await page.addStyleTag({ content: `html { font-size: ${text} }` })
    for (const [width, height] of SIZES) {
      await page.setViewportSize({ width, height })
      const wrong = await page.evaluate(() => {
        const wide = document.documentElement.scrollWidth - innerWidth
        const broken = [...document.querySelectorAll('h1 span, h2')].filter(
          (line) =>
            line.getBoundingClientRect().height >
            parseFloat(getComputedStyle(line).lineHeight) * 1.5,
        )
        const out = [...document.querySelectorAll('main :is(h1, h2, h3, p, li, a, button)')].filter(
          (node) => {
            const box = node.getBoundingClientRect()
            return box.width > 0 && (box.right > innerWidth + 1 || box.left < -1)
          },
        )
        return [
          ...(wide > 0 ? [`${wide} px`] : []),
          ...[...broken, ...out].map((n) => n.textContent),
        ]
      })
      expect(wrong, `${width} x ${height}, ${text} text`).toEqual([])
    }
  }
})

test('the front page prints the one-page CV', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Paper has one size')
  await page.goto('/')
  await sceneReady(page)
  await goTo(page, 'projects')
  await page.emulateMedia({ media: 'print' })
  await expect(page.locator('.scene')).toBeHidden()
  await expect(page.locator('#main')).toBeHidden()
  await expect(page.locator('.on-paper h1')).toBeInViewport()
  const text = (await page.locator('.on-paper').innerText()).replace(/\s+/g, ' ')
  for (const point of jobs.flatMap((job) => job.points)) expect(text).toContain(point)
  const pdf = (await page.pdf({ preferCSSPageSize: true })).toString('latin1')
  expect(pdf.match(/\/Type\s*\/Page\b/g)).toHaveLength(1)
})

test('a reload keeps the place', async ({ page }) => {
  await page.goto('/')
  await sceneReady(page)
  await goTo(page, 'projects')
  const before = await page.evaluate(() => Math.round(scrollY))
  await page.reload()
  await sceneReady(page)
  await expect(here(page)).toHaveAttribute('href', '#projects')
  expect(Math.abs((await page.evaluate(() => scrollY)) - before)).toBeLessThan(40)
})

for (const size of [
  { width: 360, height: 640 },
  { width: 844, height: 390 },
])
  test(`both ways to reach him are on the first screen at ${size.width} x ${size.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(size)
    await page.goto('/')
    const route = (await page.locator('.route').boundingBox())!
    for (const name of ['Email me', 'CV as PDF']) {
      const box = (await page.locator('.hero .button', { hasText: name }).boundingBox())!
      expect(box.y + box.height).toBeLessThanOrEqual(route.y)
    }
  })

test('the map closes with Escape and with a press beside it, and the wheel scrolls it', async ({
  page,
}) => {
  await page.setViewportSize({ width: 844, height: 390 })
  await page.goto('/')
  await sceneReady(page)
  const open = page.locator('button.here')
  const list = page.locator('#milestones')
  await open.click()
  await list.hover()
  await page.mouse.wheel(0, 300)
  await expect.poll(() => list.evaluate((node) => node.scrollTop)).toBeGreaterThan(20)
  expect(await page.evaluate(() => scrollY)).toBe(0)
  await page.keyboard.press('Escape')
  await expect(open).toHaveAttribute('aria-expanded', 'false')
  await open.click()
  await page.mouse.click(600, 10)
  await expect(open).toHaveAttribute('aria-expanded', 'false')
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
    else expect([`mailto:${person.email}`, person.linkedin, person.github, site]).toContain(href)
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
