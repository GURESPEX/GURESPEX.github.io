import { describe, expect, it } from 'vite-plus/test'
import {
  addJob,
  approve,
  count,
  createWorld,
  FLOOR,
  HANDOVER,
  MAX_OPEN,
  step,
} from '../../src/world/jobs'

const run = (world: ReturnType<typeof createWorld>, seconds: number) => {
  for (let i = 0; i < seconds * 30; i++) world = step(world, 1 / 30)
  return world
}

describe('the floor', () => {
  it('walks at 1.5 metres a second towards the job', () => {
    const world = step(addJob(createWorld([[0, 2]]), 3, 2), 0.5)
    expect(world.units[0]).toEqual({ id: 0, x: 0.75, z: 2, homeX: 0, homeZ: 2, job: 1 })
    expect(world.jobs[0]).toEqual({ id: 1, stage: 'claimed', x: 3, z: 2 })
  })

  it('sends the nearest idle agent', () => {
    const world = step(
      addJob(
        createWorld([
          [-3, 3],
          [2, 3],
        ]),
        1,
        3,
      ),
      0.1,
    )
    expect(world.units.map((unit) => unit.job)).toEqual([null, 1])
  })

  it('brings the job to the counter and leaves it there until someone approves it', () => {
    let world = run(addJob(createWorld([[1, 3]]), 2, 4), 60)
    expect(world.jobs[0]).toEqual({ id: 1, stage: 'review', x: HANDOVER.x, z: HANDOVER.z })
    expect(count(world)).toEqual({ agents: 0, review: 1, shipped: 0 })
    expect(world.units[0]).toMatchObject({ x: 1, z: 3, job: null })
    world = approve(world)
    expect(count(world)).toEqual({ agents: 0, review: 0, shipped: 1 })
    expect(approve(world)).toBe(world)
  })

  it('makes the second agent wait for the counter', () => {
    const world = run(
      addJob(
        addJob(
          createWorld([
            [-1, 3],
            [1, 3],
          ]),
          -1,
          3,
        ),
        1,
        3,
      ),
      60,
    )
    expect(world.jobs.map((job) => job.stage).sort()).toEqual(['carried', 'review'])
  })

  it('refuses a job outside the floor and a seventh open job', () => {
    let world = createWorld([[0, 3]])
    expect(addJob(world, FLOOR.maxX + 0.01, 3)).toBe(world)
    expect(addJob(world, Number.NaN, 3)).toBe(world)
    for (let i = 0; i < MAX_OPEN; i++) world = addJob(world, 1, 3)
    expect(addJob(world, 1, 3)).toBe(world)
  })
})
