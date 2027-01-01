// How a person walks, as joint angles over one cycle of two steps. The curves are the
// usual clinical averages (hip, knee and ankle in the side view), so the gait reads as
// human before any styling. Nothing here knows about the page or about three.js.

/** Angle in degrees at even steps of the cycle, heel strike first. */
const HIP = [26, 24, 17, 9, 1, -6, -11, -10, 0, 14, 25, 30, 29]
const KNEE = [6, 16, 18, 12, 7, 7, 13, 32, 55, 61, 44, 18, 6]
const ANKLE = [0, -5, 2, 6, 9, 11, 8, -9, -17, -8, 0, 2, 0]

const RAD = Math.PI / 180

export type Body = {
  /** Hip to knee, knee to ankle. */
  thigh: number
  shin: number
  /** From the ankle down to the ground, back to the heel and ahead to the ball. */
  sole: number
  heel: number
  ball: number
}

/** A smooth value on a closed curve. The last entry of a curve repeats the first point of the next. */
function curve(points: Array<number>, phase: number) {
  const n = points.length - 1
  const at = (((phase % 1) + 1) % 1) * n
  const i = Math.floor(at)
  const t = at - i
  const p = (k: number) => points[(k + n) % n]!
  const [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)]
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)))
}

export type Leg = { hip: number; knee: number; ankle: number }

/** A foot leaves the floor this far into its own cycle. */
const LIFT_OFF = 0.62

/** Joint angles of one leg in radians. Effort 1 is a normal walk, less is a stroll, more is a hurry. */
export function leg(phase: number, effort = 1): Leg {
  return {
    hip: curve(HIP, phase) * RAD * effort,
    knee: curve(KNEE, phase) * RAD * (0.7 + 0.3 * effort),
    ankle: curve(ANKLE, phase) * RAD * effort,
  }
}

/** The two ends of the sole, seen from the hip: ahead and down. */
export function soles({ hip, knee, ankle }: Leg, body: Body) {
  const shank = hip - knee
  const foot = shank + ankle
  const ahead = Math.sin(hip) * body.thigh + Math.sin(shank) * body.shin
  const down = Math.cos(hip) * body.thigh + Math.cos(shank) * body.shin
  const point = (along: number) => ({
    ahead: ahead + Math.cos(foot) * along + Math.sin(foot) * body.sole,
    down: down + Math.cos(foot) * body.sole - Math.sin(foot) * along,
  })
  return [point(-body.heel), point(body.ball)] as const
}

/** The lowest end of a foot that is not in the air carries him, so it may not move over the floor. */
export function stance(phase: number, effort: number, body: Body) {
  let best = { ahead: 0, down: -1, side: 0, end: 0 }
  for (const side of [0, 1]) {
    if ((phase + side / 2) % 1 > LIFT_OFF) continue
    soles(leg(phase + side / 2, effort), body).forEach((point, end) => {
      if (point.down > best.down) best = { ...point, side, end }
    })
  }
  return best
}

const STEP = 1 / 480

/** How far the body travels for a small turn of the cycle, with the carrying end nailed down. */
export function travel(phase: number, effort: number, body: Body) {
  const now = stance(phase, effort, body)
  const next = soles(leg(phase + STEP + now.side / 2, effort), body)[now.end]!
  return Math.max((now.ahead - next.ahead) / STEP, 0.3 * effort)
}

/** The cycle after walking a distance. Backwards is never asked: he turns round first. */
export function advance(phase: number, distance: number, effort: number, body: Body) {
  let left = Math.min(Math.abs(distance), 0.5)
  let at = phase
  while (left > 1e-5) {
    const part = Math.min(left, 0.02)
    at += part / travel(at, effort, body)
    left -= part
  }
  return at % 1
}

// ---------------------------------------------------------------- where he is

export type Walker = {
  x: number
  speed: number
  /** Where he faces: -1 left, 1 right, 0 the visitor. */ facing: number
}

/**
 * One step of time along a line towards a goal: speeding up, and slowing down in time to
 * stop on the spot. Used by him and by the robots, so nothing in the hall starts or
 * stops like a slide.
 */
export function glide(
  x: number,
  speed: number,
  goal: number,
  dt: number,
  top: number,
  grip: number,
) {
  const gap = goal - x
  const far = Math.abs(gap)
  const wanted = Math.min(top, Math.sqrt(0.9 * grip * far)) * Math.sign(gap)
  const change = wanted - speed
  const next = speed + Math.sign(change) * Math.min(Math.abs(change), grip * dt)
  const step = next * dt
  const there = far < 0.012 || (Math.sign(step) === Math.sign(gap) && Math.abs(step) >= far)
  return there ? { x: goal, speed: 0 } : { x: x + step, speed: next }
}

/** A brisk walk and a jog, in metres a second. */
export const PACE = { walk: 1.5, hurry: 3.2 }
const GRIP = 7

/**
 * One step of time towards a place in the hall. He hurries only when he has fallen
 * behind. `edge` is how far from the goal the picture ends: beyond that he is moved
 * unseen and walks in from the side.
 */
export function walkTo(walker: Walker, goal: number, dt: number, edge = Infinity): Walker {
  let { x } = walker
  if (Math.abs(goal - x) > edge) x = goal - Math.sign(goal - x) * edge
  const top = Math.abs(goal - x) > 2.2 ? PACE.hurry : PACE.walk
  const next = glide(x, walker.speed, goal, dt, top, GRIP)
  return { ...next, facing: Math.sign(next.speed) }
}
