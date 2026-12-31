import { useSyncExternalStore } from 'react'
import { addJob, approve, count, createWorld, FLOOR, isOpen, step } from './jobs'

/** Seconds the reviewer takes to read a job before it may ship. */
export const REVIEW_SECONDS = 3.4
/** Seconds an approved job rides the belt. It counts as shipped when it is through the door. */
export const BELT_SECONDS = 2.6
/** After a job goes on the belt, the next one waits this long, until the door is shut again. */
export const NEXT_AFTER = 3.6
/** Places the button puts a job, apart from each other and in view on a phone. */
const SPOTS: Array<[number, number]> = [
  [-0.7, 2.3],
  [0.5, 2.4],
  [2.6, 2.5],
  [-2.3, 3.0],
  [-0.4, 3.4],
  [0.9, 3.6],
]

let world = createWorld([
  [-1.5, 2.4],
  [1.7, 2.9],
  [-3.1, 3.6],
])
let reviewing = 0
/** Seconds left on the belt for each approved job. */
let belt: Array<number> = []
/** Seconds until the counter takes the next job. */
let wait = 0
let paused = false
let visited = false
let snapshot = { ...count(world), full: false, paused }

/** What the page says: a job on the belt is out of review only when it is out of the door. */
function told() {
  const { agents, review, shipped } = count(world)
  return { agents, review: review + belt.length, shipped: shipped - belt.length }
}

const listeners = new Set<() => void>()

function publish(full = false) {
  const next = { ...told(), full, paused }
  if (
    next.agents === snapshot.agents &&
    next.review === snapshot.review &&
    next.shipped === snapshot.shipped &&
    next.full === snapshot.full &&
    next.paused === snapshot.paused
  )
    return
  snapshot = next
  for (const listener of listeners) listener()
}

export const floor = {
  get world() {
    return world
  },
  /** 0 when the counter is empty, then up to 1 while a job is read. */
  get review() {
    return count(world).review ? Math.min(reviewing / REVIEW_SECONDS, 1) : 0
  },
  /** True while anything is on its way, the belt included. */
  get busy() {
    return belt.length > 0 || world.jobs.some(isOpen)
  },
  /** True once the visitor has given a job. From then on every job on the floor is theirs. */
  get visited() {
    return visited
  },
  /** Drops a job at the nearest point the agents can reach. */
  drop(x: number, z: number, byVisitor = true) {
    visited ||= byVisitor
    // A job given to a paused floor would not be seen.
    if (byVisitor) paused = false
    const before = world
    world = addJob(
      world,
      Math.min(Math.max(x, FLOOR.minX), FLOOR.maxX),
      Math.min(Math.max(z, FLOOR.minZ), FLOOR.maxZ),
    )
    publish(world === before)
    return world !== before
  },
  /** Drops a job in a free place. */
  give(byVisitor = true) {
    const free = SPOTS.filter(([x, z]) =>
      world.jobs.every((job) => !isOpen(job) || Math.hypot(job.x - x, job.z - z) > 0.8),
    )
    const [x, z] = (free.length ? free : SPOTS)[Math.floor(Math.random() * (free.length || 6))]!
    return this.drop(x, z, byVisitor)
  },
  pause(value: boolean) {
    paused = value
    publish()
  },
  tick(seconds: number) {
    if (paused) return
    wait = Math.max(0, wait - seconds)
    world = step(world, seconds, wait === 0)
    belt = belt.map((left) => left - seconds).filter((left) => left > 0)
    if (count(world).review) {
      reviewing += seconds
      if (reviewing >= REVIEW_SECONDS) {
        world = approve(world)
        belt.push(BELT_SECONDS)
        wait = NEXT_AFTER
        reviewing = 0
      }
    }
    publish(snapshot.full && count(world).agents + count(world).review > 5)
  },
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useFloor = () =>
  useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => snapshot,
  )
