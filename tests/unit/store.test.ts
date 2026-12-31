import { expect, it } from 'vite-plus/test'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { BELT_SECONDS, floor, NEXT_AFTER, REVIEW_SECONDS, useFloor } from '../../src/world/store'

const wait = (seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 30); i++) floor.tick(1 / 30)
}
const stage = () => floor.world.jobs.at(-1)!.stage

it('knows its own jobs from the ones a visitor gave', () => {
  floor.drop(0.5, 3, false)
  expect(floor.visited).toBe(false)
  wait(30)
  expect(floor.world.shipped).toBe(1)
})

it('reads a job for the full review time before it ships', () => {
  const before = floor.world.shipped
  expect(floor.drop(0.5, 3)).toBe(true)
  expect(floor.visited).toBe(true)
  let ticks = 0
  while (stage() !== 'review' && ticks++ < 3000) floor.tick(1 / 30)
  expect(stage()).toBe('review')
  wait(REVIEW_SECONDS - 0.2)
  expect(floor.world.shipped).toBe(before)
  expect(floor.review).toBeGreaterThan(0.8)
  wait(0.3)
  expect(floor.world.shipped).toBe(before + 1)
  expect(floor.review).toBe(0)

  // The next job gets its own full reading.
  floor.drop(0.5, 3)
  while (!floor.world.jobs.some((job) => job.stage === 'review') && ticks++ < 6000)
    floor.tick(1 / 30)
  wait(REVIEW_SECONDS - 0.2)
  expect(floor.world.shipped).toBe(before + 1)
})

it('brings a drop from outside to the edge of the floor, and turns down the seventh', () => {
  wait(60)
  expect(floor.drop(99, -99)).toBe(true)
  expect(floor.world.jobs.at(-1)).toMatchObject({ x: 4.2, z: 1.7 })
  for (let i = 0; i < 5; i++) expect(floor.drop(0, 3)).toBe(true)
  expect(floor.drop(0, 3)).toBe(false)
})

it('tells the page a job is shipped only when it is through the door', () => {
  // What a component on the page would read.
  const told = () => {
    let seen!: ReturnType<typeof useFloor>
    renderToString(
      createElement(() => {
        seen = useFloor()
        return null
      }),
    )
    return seen
  }
  wait(120)
  const before = told().shipped
  floor.drop(0.5, 3)
  let ticks = 0
  while (floor.world.shipped === before && ticks++ < 3000) floor.tick(1 / 30)
  // Approved, and riding the belt.
  expect(told()).toMatchObject({ review: 1, shipped: before })
  wait(BELT_SECONDS - 0.2)
  expect(told()).toMatchObject({ review: 1, shipped: before })
  expect(floor.busy).toBe(true)
  wait(0.4)
  expect(told()).toMatchObject({ review: 0, shipped: before + 1 })
  expect(floor.busy).toBe(false)
})

it('puts the next job on the counter only after the door is shut again', () => {
  wait(120)
  const before = floor.world.shipped
  for (const x of [-1, 0, 1]) floor.drop(x, 3)
  let since = Infinity
  let last = before
  for (let i = 0; i < 60 * 30 && floor.world.shipped < before + 3; i++) {
    floor.tick(1 / 30)
    since += 1 / 30
    if (floor.world.shipped > last) {
      last = floor.world.shipped
      since = 0
    }
    if (floor.review > 0 && last > before) expect(since).toBeGreaterThan(NEXT_AFTER - 0.1)
  }
  expect(floor.world.shipped).toBe(before + 3)
})
