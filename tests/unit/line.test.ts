import { describe, expect, it } from 'vite-plus/test'
import {
  addJob,
  approve,
  crates,
  createWorld,
  DESK,
  feeling,
  MAX_OPEN,
  PADS,
  ROLES,
  SIZE,
  status,
  step,
  strip,
} from '../../src/world/line'
import type { World } from '../../src/world/line'

/** Where each crate is along the line, as it is drawn: in front of the robot that holds it. */
function places(world: World) {
  const out: Array<{ x: number; z: number; high: boolean }> = []
  world.pads.forEach((crate, k) => crate && out.push({ x: PADS[k]!, z: 0, high: false }))
  world.robots.forEach((robot) => {
    if (!robot.crate) return
    const ahead = robot.mode === 'lift' ? -1 : robot.mode === 'work' ? 0 : 1
    out.push({ x: robot.x + ahead * SIZE.hold, z: ahead ? 0 : -SIZE.hold, high: false })
  })
  if (world.rail) out.push({ x: world.rail.x, z: -1, high: true })
  return out
}

/** Ten minutes at thirty steps a second, with jobs and approvals at uneven moments. */
function longRun(each: (world: World) => void) {
  let world = createWorld()
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 30 * 600; i++) {
    if (random() < 0.02) world = addJob(world)
    if (random() < 0.008) world = approve(world)
    world = step(world, 1 / 30)
    each(world)
  }
  return world
}

describe('the line of agents', () => {
  it('never lets two robots or two crates touch', () => {
    let robots = Infinity
    let boxes = Infinity
    const end = longRun((world) => {
      for (let k = 1; k < world.robots.length; k++)
        robots = Math.min(robots, world.robots[k]!.x - world.robots[k - 1]!.x)
      const all = places(world)
      all.forEach((a, i) =>
        all.slice(i + 1).forEach((b) => {
          if (a.high === b.high)
            boxes = Math.min(boxes, Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z)))
        }),
      )
    })
    expect(robots).toBeGreaterThan(2 * SIZE.robot)
    expect(boxes).toBeGreaterThanOrEqual(2 * SIZE.crate - 1e-6)
    expect(end.shipped).toBeGreaterThan(20)
  })

  it('keeps each robot on its own strip and each crate in one place', () => {
    longRun((world) => {
      world.robots.forEach((robot, k) => {
        expect(robot.x).toBeGreaterThanOrEqual(strip(k).from - 1e-6)
        expect(robot.x).toBeLessThanOrEqual(strip(k).to + 1e-6)
      })
      const ids = crates(world).map((crate) => crate.id)
      expect(new Set(ids).size).toBe(ids.length)
      expect(world.shipped).toBe(world.nextId - 1 - ids.length)
    })
  }, 20000)

  it('ships nothing without approval, and sends a faulty job back once', () => {
    let world = addJob(addJob(createWorld()))
    let back = 0
    let before = world
    for (let i = 0; i < 30 * 120; i++) {
      if (i === 200) world = addJob(world)
      world = step(world, 1 / 30)
      if (world.rail && !before.rail) back++
      before = world
    }
    expect(world.shipped).toBe(0)
    expect(world.pads[DESK]).toEqual({ id: 1, returned: false })
    expect(approve(world).shipped).toBe(1)
    for (let i = 0; i < 30 * 90; i++) world = step(approve(world), 1 / 30)
    expect(world.shipped).toBe(2)
    expect(back).toBe(1)
  })

  it('takes no more jobs than it has room for', () => {
    let world = createWorld()
    for (let i = 0; i < 30 * 200; i++) world = step(addJob(world), 1 / 30)
    expect(crates(world)).toHaveLength(MAX_OPEN)
    expect(addJob(world)).toBe(world)
  })

  it('shows a face and a word for everything a robot does', () => {
    const faces = new Set<string>()
    const words = new Set<string>()
    longRun((world) =>
      ROLES.forEach((_, k) => {
        faces.add(feeling(world, k))
        words.add(status(world, k))
      }),
    )
    expect(faces.size).toBe(7)
    for (const word of ['Planning', 'Found a fault', 'Sending back', 'Fixing', 'Waiting', 'Asleep'])
      expect(words).toContain(word)
  })
})
