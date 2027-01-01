import { useSyncExternalStore } from 'react'
import {
  addJob,
  approve,
  crates,
  createWorld,
  DESK,
  feeling,
  MAX_OPEN,
  ROLES,
  status,
  step,
} from './line'

/** Seconds he reads the proof before he signs by himself. The visitor may sign first. */
export const REVIEW_SECONDS = 9
/** With fewer jobs than this in the line a new one comes in by itself. */
const QUIET = 3
const NEW_AFTER = 5

let world = createWorld()
let reading = 0
let quiet = NEW_AFTER
let paused = false
/** What the visitor did last, for the line of words under the buttons. */
let news: 'sent' | 'full' | 'reading' | 'signed' | '' = ''
/** What the evidence on his desk says: whether the checker had sent this job back once. */
let fixed = false

const told = () => ({
  status: ROLES.map((_, k) => status(world, k)).join('|'),
  feeling: ROLES.map((_, k) => feeling(world, k)).join('|'),
  waiting: world.pads[DESK] !== null,
  fixed,
  open: crates(world).length,
  shipped: world.shipped,
  paused,
  news,
})

let snapshot = told()
const listeners = new Set<() => void>()

function publish() {
  fixed = world.pads[DESK]?.returned ?? fixed
  const next = told()
  const keys = Object.keys(next) as Array<keyof typeof next>
  if (keys.every((key) => next[key] === snapshot[key])) return
  snapshot = next
  for (const listener of listeners) listener()
}

export const line = {
  get world() {
    return world
  },
  get paused() {
    return paused
  },
  /** The visitor's own job. No room means the line is full, and it says so. */
  send() {
    const before = world
    paused = false
    world = addJob(world)
    news = world === before ? 'full' : 'sent'
    quiet = NEW_AFTER
    publish()
    return world !== before
  },
  /** The visitor is on the way to the desk, so he waits for them. */
  wait() {
    reading = 0
    news = 'reading'
    publish()
  },
  sign() {
    if (world.pads[DESK] === null) return false
    world = approve(world)
    reading = 0
    news = 'signed'
    publish()
    return true
  },
  pause(value: boolean) {
    paused = value
    publish()
  },
  /** For a visitor who asked for no motion: the work is done at once, up to his desk. */
  finish() {
    for (let i = 0; i < 3600 && world.pads[DESK] === null; i++) world = step(world, 1 / 30)
    publish()
  },
  tick(seconds: number) {
    if (paused) return
    world = step(world, seconds)
    quiet -= seconds
    if (quiet <= 0 && crates(world).length < Math.min(QUIET, MAX_OPEN)) {
      world = addJob(world)
      quiet = NEW_AFTER
    }
    reading = world.pads[DESK] ? reading + seconds : 0
    if (reading >= REVIEW_SECONDS) {
      world = approve(world)
      reading = 0
    }
    publish()
  },
}

const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export const useLine = () =>
  useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => snapshot,
  )
