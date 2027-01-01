// The line of five agents: plan, build, test, check, prove. Pure rules, no drawing.
// Nothing can run into anything because of how the floor is shared out: each robot owns
// the strip between two pads, and a pad holds one crate.
import hall from './hall.json' with { type: 'json' }
import { glide } from './walk.ts'

export const ROLES = ['plan', 'build', 'test', 'check', 'prove'] as const

/** `returned` once the checker has sent it back. It happens to a job at most once. */
export type Crate = { id: number; returned: boolean }
/** What a robot is doing, in the order a job goes through its hands. */
export type Mode = 'idle' | 'lift' | 'carry' | 'work' | 'haul' | 'wait' | 'lower' | 'back'
export type Robot = {
  mode: Mode
  x: number
  speed: number
  /** Seconds in this mode. */
  since: number
  crate: Crate | null
}
export type World = {
  robots: Array<Robot>
  /** Pad 0 takes new jobs. The last pad is his desk. */
  pads: Array<Crate | null>
  /** The overhead rail from the checker back to the builder. */
  rail: { crate: Crate; x: number; speed: number } | null
  nextId: number
  shipped: number
}

const { first, pitch } = hall.line
export const PADS = Array.from({ length: hall.line.pads }, (_, k) => first + k * pitch)
export const DESK = PADS.length - 1
const BUILDER = 1
const CHECKER = 3
/** The rail starts over the pad after the checker. */
export const RAIL = { from: PADS[CHECKER + 1]!, to: PADS[BUILDER]! }

/** More than this and a job sent back could find every place taken. */
export const MAX_OPEN = 5
/** Half of a robot, half of a crate, and how far in front a robot holds one. In metres. */
export const SIZE = { robot: 0.27, crate: 0.18, hold: 0.36 }
/** From a pad to the nearest place a robot may stand. */
const REACH = 0.64
/** With a crate in its hands and the next pad taken, a robot stops this much earlier. */
const QUEUE = 0.45

const SPEED = 0.95
const GRIP = 2.6
const RAIL_SPEED = 1.9
export const SECONDS = { lift: 0.9, lower: 0.9, work: [2.6, 3.6, 3, 2.8, 2.4] }

export const strip = (robot: number) => ({
  from: PADS[robot]! + REACH,
  to: PADS[robot + 1]! - REACH,
  bench: (PADS[robot]! + PADS[robot + 1]!) / 2,
})

export function createWorld(): World {
  return {
    robots: ROLES.map((_, k) => ({
      mode: 'idle',
      x: strip(k).from,
      speed: 0,
      since: 0,
      crate: null,
    })),
    pads: PADS.map(() => null),
    rail: null,
    nextId: 1,
    shipped: 0,
  }
}

/** Every crate that is anywhere in the hall. */
export const crates = (world: World) =>
  [...world.pads, ...world.robots.map((robot) => robot.crate), world.rail?.crate ?? null].filter(
    (crate) => crate !== null,
  )

/** One job in three has a fault, and the checker finds it the first time it comes by. */
export const faulty = (crate: Crate) => crate.id % 3 === 2 && !crate.returned

/** Nothing on the pad, and the robot that takes from it has moved off with what it took. */
function free(world: World, pad: number) {
  const taker = world.robots[pad]
  return world.pads[pad] === null && !(taker?.crate && taker.x < strip(pad).from + QUEUE - 1e-6)
}

/** A new job on the first pad. The same world back means there is no room. */
export function addJob(world: World): World {
  if (!free(world, 0) || crates(world).length >= MAX_OPEN) return world
  const pads = [...world.pads]
  pads[0] = { id: world.nextId, returned: false }
  return { ...world, pads, nextId: world.nextId + 1 }
}

/** The only way out of the door. */
export function approve(world: World): World {
  if (world.pads[DESK] === null) return world
  const pads = [...world.pads]
  pads[DESK] = null
  return { ...world, pads, shipped: world.shipped + 1 }
}

/** Time passes. Each robot finishes at most one thing in a step. */
export function step(world: World, dt: number): World {
  if (!(dt > 0)) return world
  const next: World = { ...world, pads: [...world.pads], robots: [...world.robots] }

  // Work sent back goes first, or new plans could keep it waiting for ever.
  if (next.rail) {
    const at = glide(next.rail.x, next.rail.speed, RAIL.to, dt, RAIL_SPEED, GRIP)
    next.rail = { ...next.rail, ...at }
    const planner = next.robots[BUILDER - 1]!
    const near = planner.crate !== null && planner.x > strip(BUILDER - 1).to - QUEUE + 1e-6
    if (at.x === RAIL.to && free(next, BUILDER) && !near) {
      next.pads[BUILDER] = next.rail.crate
      next.rail = null
    }
  }

  // From the end of the line to the start, so a place that empties is filled in the same step.
  for (let k = next.robots.length - 1; k >= 0; k--) next.robots[k] = act(next, k, dt)
  return next
}

/** One robot's turn. It changes the pads and the rail of `world`, which belongs to this step. */
function act(world: World, k: number, dt: number): Robot {
  const robot = world.robots[k]!
  const { from, to, bench } = strip(k)
  const since = robot.since + dt
  const turn = (mode: Mode, change: Partial<Robot> = {}): Robot => ({
    ...robot,
    ...change,
    mode,
    since: 0,
  })
  const go = (goal: number) => glide(robot.x, robot.speed, goal, dt, SPEED, GRIP)
  const stay = (change: Partial<Robot> = {}): Robot => ({ ...robot, ...change, since })

  switch (robot.mode) {
    case 'idle': {
      const crate = world.pads[k]!
      if (!crate) return stay()
      world.pads[k] = null
      return turn('lift', { crate })
    }
    case 'lift':
      return since < SECONDS.lift ? stay() : turn('carry')
    case 'carry': {
      const at = go(bench)
      return at.x === bench ? turn('work', at) : stay(at)
    }
    case 'work':
      return since < SECONDS.work[k]! ? stay() : turn('haul')
    case 'haul':
    case 'wait': {
      const back = k === CHECKER && faulty(robot.crate!)
      const open = back
        ? world.rail === null && world.pads[k + 1] === null
        : free(world, k + 1) && !(k + 1 === BUILDER && world.rail?.x === RAIL.to)
      const goal = open ? to : to - QUEUE
      // Past the queue line it has been promised the pad, and goes on.
      const at = go(Math.max(goal, Math.min(robot.x, to)))
      if (at.x < to) {
        const mode = !open && at.speed === 0 ? 'wait' : 'haul'
        return mode === robot.mode ? stay(at) : turn(mode, at)
      }
      if (!open) return stay(at)
      if (back) world.rail = { crate: { ...robot.crate!, returned: true }, x: RAIL.from, speed: 0 }
      else world.pads[k + 1] = robot.crate
      return turn('lower', { ...at, crate: null })
    }
    case 'lower':
      return since < SECONDS.lower ? stay() : turn('back')
    case 'back': {
      const at = go(from)
      return at.x === from ? turn('idle', at) : stay(at)
    }
  }
}

// ---------------------------------------------------------------- what the robots show

export type Feeling = 'open' | 'focus' | 'happy' | 'sad' | 'surprise' | 'sleep' | 'think'

/** What its eyes show. It is read off what the robot is doing, so a face never lies. */
export function feeling(world: World, k: number): Feeling {
  const { mode, since, crate } = world.robots[k]!
  if (mode === 'idle') return since > 7 ? 'sleep' : 'open'
  if (mode === 'lift') return crate?.returned && k === BUILDER ? 'surprise' : 'open'
  if (mode === 'work') {
    if (k === CHECKER && crate && faulty(crate) && since > 1.4) return 'surprise'
    return k === 0 || k === CHECKER ? 'think' : 'focus'
  }
  if (mode === 'wait') return 'sad'
  if (mode === 'lower' || (mode === 'back' && since < 1)) return 'happy'
  return 'open'
}

const WORKING = ['Planning', 'Building', 'Testing', 'Checking', 'Writing proof']

/** The same in words, for the label over its head and for the list on the page. */
export function status(world: World, k: number): string {
  const { mode, since, crate } = world.robots[k]!
  const back = k === CHECKER && crate !== null && faulty(crate)
  switch (mode) {
    case 'idle':
      return since > 7 ? 'Asleep' : 'Ready'
    case 'lift':
      return 'Picking up'
    case 'carry':
      return 'Carrying'
    case 'work':
      if (back && since > 1.4) return 'Found a fault'
      return crate?.returned && k === BUILDER ? 'Fixing' : WORKING[k]!
    case 'wait':
      return 'Waiting'
    case 'haul':
      return back ? 'Sending back' : 'Carrying'
    case 'lower':
      return 'Handing over'
    case 'back':
      return 'Done'
  }
}
