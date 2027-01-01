import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, expect, test, vi } from 'vite-plus/test'
import { crates, DESK, MAX_OPEN } from '../../src/world/line'

// The store has one world, so every test takes a fresh copy of the module.
let line: (typeof import('../../src/world/store'))['line']
let useLine: (typeof import('../../src/world/store'))['useLine']
let REVIEW_SECONDS: number

beforeEach(async () => {
  vi.resetModules()
  ;({ line, useLine, REVIEW_SECONDS } = await import('../../src/world/store'))
})

/** Runs the line and stops as soon as `until` is true. */
function run(seconds: number, until: () => boolean = () => false) {
  for (let t = 0; t < seconds; t += 1 / 30) {
    if (until()) return true
    line.tick(1 / 30)
  }
  return until()
}
const waiting = () => line.world.pads[DESK] !== null

/** What the page is told. */
function told() {
  let seen!: ReturnType<typeof useLine>
  renderToStaticMarkup(
    createElement(() => {
      seen = useLine()
      return null
    }),
  )
  return seen
}

test('the line finds its own work, and he signs it off when the visitor does not', () => {
  expect(run(90, waiting)).toBe(true)
  expect(line.world.shipped).toBe(0)
  run(REVIEW_SECONDS - 0.5)
  expect(line.world.shipped).toBe(0)
  run(1)
  expect(line.world.shipped).toBe(1)
})

test('the visitor may sign first, but only when there is something to sign', () => {
  expect(line.sign()).toBe(false)
  expect(line.world.shipped).toBe(0)
  run(90, waiting)
  expect(line.sign()).toBe(true)
  expect(line.world.shipped).toBe(1)
})

test('the visitor can fill the line, and is told when it is full', () => {
  let sent = 0
  for (let t = 0; t < 30 * 200 && crates(line.world).length < MAX_OPEN; t++) {
    if (line.send()) sent++
    line.tick(1 / 30)
  }
  expect(sent).toBeGreaterThanOrEqual(MAX_OPEN)
  expect(crates(line.world).length).toBe(MAX_OPEN)
  expect(line.send()).toBe(false)
  expect(crates(line.world).length).toBe(MAX_OPEN)
})

test('while it is paused nothing moves, and a new job starts it again', () => {
  run(20)
  const before = line.world
  line.pause(true)
  run(5)
  expect(line.world).toBe(before)
  line.send()
  expect(line.paused).toBe(false)
  run(1)
  expect(line.world).not.toBe(before)
})

test('the page is told what the visitor did', () => {
  expect(told()).toMatchObject({ news: '', open: 0, shipped: 0, waiting: false })
  line.send()
  expect(told()).toMatchObject({ news: 'sent', open: 1 })
  for (let k = 0; k < 60 && line.send(); k++) line.tick(3)
  expect(told().news).toBe('full')
  run(90, waiting)
  line.sign()
  expect(told()).toMatchObject({ news: 'signed', shipped: 1, waiting: false })
})

test('by itself the line takes on three jobs, one after the other', () => {
  let most = 0
  let last = 0
  run(200, () => {
    const open = crates(line.world).length
    expect(open - last).toBeLessThanOrEqual(1)
    most = Math.max(most, (last = open))
    return false
  })
  expect(most).toBe(3)
})
