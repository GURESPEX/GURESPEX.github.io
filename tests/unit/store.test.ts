import { expect, it } from 'vite-plus/test'
import { floor, REVIEW_SECONDS } from '../../src/world/store'

const wait = (seconds: number) => {
  for (let i = 0; i < Math.round(seconds * 30); i++) floor.tick(1 / 30)
}
const stage = () => floor.world.jobs[0]!.stage

it('reads a job for the full review time before it ships', () => {
  expect(floor.drop(0.5, 3)).toBe(true)
  let ticks = 0
  while (stage() !== 'review' && ticks++ < 3000) floor.tick(1 / 30)
  expect(stage()).toBe('review')
  wait(REVIEW_SECONDS - 0.2)
  expect(floor.world.shipped).toBe(0)
  expect(floor.review).toBeGreaterThan(0.8)
  wait(0.3)
  expect(floor.world.shipped).toBe(1)
  expect(floor.review).toBe(0)

  // The next job gets its own full reading.
  floor.drop(0.5, 3)
  while (!floor.world.jobs.some((job) => job.stage === 'review') && ticks++ < 6000)
    floor.tick(1 / 30)
  wait(REVIEW_SECONDS - 0.2)
  expect(floor.world.shipped).toBe(1)
})

it('brings a drop from outside to the edge of the floor, and turns down the seventh', () => {
  wait(60)
  expect(floor.drop(99, -99)).toBe(true)
  expect(floor.world.jobs.at(-1)).toMatchObject({ x: 4.2, z: 1.7 })
  for (let i = 0; i < 5; i++) expect(floor.drop(0, 3)).toBe(true)
  expect(floor.drop(0, 3)).toBe(false)
})
