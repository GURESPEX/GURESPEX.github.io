import { useSyncExternalStore } from 'react'
import { addJob, approve, count, createWorld, FLOOR, step } from './jobs'

/** Seconds the reviewer takes to read a job before it may ship. */
export const REVIEW_SECONDS = 2.8

let world = createWorld([
  [-1.5, 2.4],
  [1.7, 2.9],
  [-3.1, 3.6],
])
let reviewing = 0
let paused = false
let visited = false
let snapshot = { ...count(world), full: false, paused }
const listeners = new Set<() => void>()

function publish(full = false) {
  const next = { ...count(world), full, paused }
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
    return snapshot.review ? Math.min(reviewing / REVIEW_SECONDS, 1) : 0
  },
  /** True once the visitor has given a job. From then on every job on the floor is theirs. */
  get visited() {
    return visited
  },
  /** Drops a job at the nearest point the agents can reach. */
  drop(x: number, z: number, byVisitor = true) {
    visited ||= byVisitor
    const before = world
    world = addJob(
      world,
      Math.min(Math.max(x, FLOOR.minX), FLOOR.maxX),
      Math.min(Math.max(z, FLOOR.minZ), FLOOR.maxZ),
    )
    publish(world === before)
    return world !== before
  },
  pause(value: boolean) {
    paused = value
    publish()
  },
  tick(seconds: number) {
    if (paused) return
    world = step(world, seconds)
    if (count(world).review) {
      reviewing += seconds
      if (reviewing >= REVIEW_SECONDS) {
        world = approve(world)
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
