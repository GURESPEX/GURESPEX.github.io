// The tour: which place in the hall belongs to which place on the page. Pure, so the
// route in the page, the camera and the figure can never disagree.
import hall from './hall.json' with { type: 'json' }
import { DESK, PADS, strip } from './line.ts'

export type StopId = keyof typeof hall.stops

/** One thing to stand beside: where it is, and where he stands for it. */
export type Point = { x: number; him: number }

const at = (stop: StopId, points: Array<[thing: number, him: number]>): Array<Point> =>
  points.map(([thing, him]) => ({
    x: hall.stops[stop] + thing,
    him: hall.stops[stop] + thing + him,
  }))

/** The things of every stop, in the order of the lines they belong to. */
export const POINTS: Record<StopId, Array<Point>> = {
  hero: at('hero', [[0.9, -0.35]]),
  'job-0': at('job-0', [
    [-2.3, 0.95],
    [-0.2, 0.95],
    [1.85, -0.95],
    [3.4, -1.0],
  ]),
  'job-1': at('job-1', [
    [-2.1, 0.95],
    [0.35, 1.05],
    [2.8, -1.05],
  ]),
  'job-2': at('job-2', [
    [-2.2, 1.0],
    [0.35, 1.0],
    [2.8, -1.1],
  ]),
  'job-3': at('job-3', [
    [-2.2, 1.0],
    [1.05, -0.7],
  ]),
  method: [
    ...PADS.slice(0, DESK).map((_, k) => ({ x: strip(k).bench, him: PADS[k]! })),
    { x: PADS[DESK]! + 0.85, him: PADS[DESK]! - 0.7 },
  ],
  projects: at(
    'projects',
    Array.from({ length: 6 }, (): [number, number] => [-0.85, 2.8]),
  ),
  skills: at('skills', [
    [-2.3, 1.05],
    [-1.1, 1.0],
    [0.1, 1.0],
    [1.3, -1.05],
    [2.3, -1.05],
  ]),
  education: at('education', [
    [0.2, -1.0],
    [2.1, -1.05],
  ]),
  contact: at('contact', [[0.5, -0.45]]),
}

export const STOPS = Object.keys(POINTS) as Array<StopId>

/** From `from` to `to` in page pixels a stop holds the screen. Between two stops he is on his way. */
export type Hold = { id: StopId; from: number; to: number }
export type Place = {
  /** The stop that holds the screen, or the nearer one on the way. */
  stop: number
  point: number
  /** What the camera looks at, and where he should be. */
  x: number
  him: number
  /** The way between two stops: 0 at the one before, 1 at the one after. */
  between: number
  before: number
  /** 0 at the first stop, 1 at the last, and always growing: where the robot is on the route. */
  route: number
}

const clamp = (v: number) => Math.min(1, Math.max(0, v))
const ease = (t: number) => t * t * (3 - 2 * t)
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** How far from the visitor he walks at `x`. By the line of robots he walks behind them, so he never
 * hides one, and he changes lanes before the first pad and after the last. */
export function laneAt(x: number) {
  const back = Math.min((x - PADS[0]! + 5) / 3.4, (PADS[DESK]! + 4.4 - x) / 3.4)
  return mix(hall.lane, hall.behind, ease(clamp(back)))
}

/** Within a stop he stays beside a thing for most of its share, and walks to the next for the rest. */
function within(points: Array<Point>, t: number) {
  const n = points.length
  const share = Math.min(t * n, n - 1e-9)
  const i = Math.floor(share)
  const rest = share - i
  // The walk to the next thing starts late in one share and ends early in the other.
  const edge = 0.24
  const from = rest < edge && i > 0 ? i - 1 : i
  const to = rest > 1 - edge && i < n - 1 ? i + 1 : i
  const way = from < i ? 0.5 + rest / edge / 2 : to > i ? (rest - 1 + edge) / edge / 2 : 0
  const a = points[from < i ? from : i]!
  const b = points[from < i ? i : to]!
  return { point: i, x: mix(a.x, b.x, ease(way)), him: mix(a.him, b.him, ease(way)) }
}

/** Everything that follows from how far the page has been scrolled. */
export function placeAt(holds: Array<Hold>, y: number): Place {
  const last = holds.length - 1
  let before = 0
  for (let k = 0; k <= last; k++) if (y >= holds[k]!.from) before = k
  const here = holds[before]!
  const length = Math.max(here.to - here.from, 1)
  const held = clamp((y - here.from) / length)
  const inside = within(POINTS[here.id], held)
  const next = holds[before + 1]
  const between = next && y > here.to ? clamp((y - here.to) / Math.max(next.from - here.to, 1)) : 0
  const along = next ? between : 0
  // On the route each stop is a dot, and its hold is the walk around the dot.
  const route = clamp((before + (held - 0.5) * 0.5 + along * 0.5) / last)
  if (!next || !between) return { stop: before, ...inside, between: 0, before, route }
  const a = POINTS[here.id].at(-1)!
  const b = POINTS[next.id][0]!
  const t = ease(between)
  const stop = between < 0.5 ? before : before + 1
  return {
    stop,
    point: stop === before ? POINTS[here.id].length - 1 : 0,
    x: mix(a.x, b.x, t),
    him: mix(a.him, b.him, t),
    between,
    before,
    route,
  }
}

/** Where to scroll to, for one thing of one stop. */
export function scrollFor(holds: Array<Hold>, id: StopId, point = 0) {
  const hold = holds.find((one) => one.id === id)
  if (!hold) return 0
  return hold.from + ((point + 0.5) / POINTS[id].length) * (hold.to - hold.from)
}
