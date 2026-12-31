// The rules of the floor. Agents fetch and carry; only a review can ship a job.
// Pure functions, so the promise the page makes can be checked (verify/check.mjs).

export type Stage = 'waiting' | 'claimed' | 'carried' | 'review' | 'shipped'

export type Job = { id: number; stage: Stage; x: number; z: number }

export type Unit = {
  id: number
  x: number
  z: number
  /** Where it stands when there is nothing to do. */
  homeX: number
  homeZ: number
  job: number | null
}

export type World = {
  jobs: Array<Job>
  units: Array<Unit>
  shipped: number
  nextId: number
}

export const MAX_OPEN = 6
export const FLOOR = { minX: -4.2, maxX: 4.2, minZ: 1.7, maxZ: 5.2 }
/** Where a unit stands to put a job on the counter. */
export const HANDOVER = { x: 0, z: 1.55 }
const SPEED = 1.5

export const onFloor = (x: number, z: number) =>
  x >= FLOOR.minX && x <= FLOOR.maxX && z >= FLOOR.minZ && z <= FLOOR.maxZ

export const isOpen = (job: Job) => job.stage !== 'shipped'

export function createWorld(homes: Array<[number, number]>): World {
  return {
    jobs: [],
    units: homes.map(([x, z], id) => ({ id, x, z, homeX: x, homeZ: z, job: null })),
    shipped: 0,
    nextId: 1,
  }
}

/** Puts a job on the floor. A full floor or a point outside it gives the same world back. */
export function addJob(world: World, x: number, z: number): World {
  if (!onFloor(x, z) || world.jobs.filter(isOpen).length >= MAX_OPEN) return world
  return {
    ...world,
    jobs: [...world.jobs, { id: world.nextId, stage: 'waiting', x, z }],
    nextId: world.nextId + 1,
  }
}

function walk(unit: Unit, x: number, z: number, distance: number): [Unit, boolean] {
  const dx = x - unit.x
  const dz = z - unit.z
  const left = Math.hypot(dx, dz)
  if (left <= distance) return [{ ...unit, x, z }, true]
  return [
    { ...unit, x: unit.x + (dx / left) * distance, z: unit.z + (dz / left) * distance },
    false,
  ]
}

/** Moves the agents on by `seconds`. It never ships anything. With `clear` false the counter takes no job. */
export function step(world: World, seconds: number, clear = true): World {
  if (!(seconds > 0)) return world
  const jobs = new Map(world.jobs.map((job) => [job.id, job]))
  const units = world.units.map((unit) => ({ ...unit }))

  for (const job of world.jobs) {
    if (job.stage !== 'waiting') continue
    let nearest: Unit | undefined
    for (const unit of units) {
      if (unit.job !== null) continue
      if (
        !nearest ||
        Math.hypot(unit.x - job.x, unit.z - job.z) <
          Math.hypot(nearest.x - job.x, nearest.z - job.z)
      )
        nearest = unit
    }
    if (!nearest) break
    nearest.job = job.id
    jobs.set(job.id, { ...job, stage: 'claimed' })
  }

  const moved = units.map((unit) => {
    const job = unit.job === null ? undefined : jobs.get(unit.job)
    if (!job) return walk(unit, unit.homeX, unit.homeZ, seconds * SPEED)[0]

    if (job.stage === 'claimed') {
      const [next, there] = walk(unit, job.x, job.z, seconds * SPEED)
      if (there) jobs.set(job.id, { ...job, stage: 'carried' })
      return next
    }

    const [next, there] = walk(unit, HANDOVER.x, HANDOVER.z, seconds * SPEED)
    // One job on the counter at a time. The next unit waits its turn.
    const counterFree = clear && ![...jobs.values()].some((other) => other.stage === 'review')
    if (there && counterFree) {
      jobs.set(job.id, { ...job, stage: 'review', x: next.x, z: next.z })
      return { ...next, job: null }
    }
    jobs.set(job.id, { ...job, x: next.x, z: next.z })
    return next
  })

  return { ...world, jobs: [...jobs.values()], units: moved }
}

/** The human decision. Ships the job on the counter; with none there, nothing changes. */
export function approve(world: World): World {
  const job = world.jobs.find((candidate) => candidate.stage === 'review')
  if (!job) return world
  return {
    ...world,
    // Older shipped jobs have left the floor for good.
    jobs: world.jobs
      .filter(isOpen)
      .map((other) => (other === job ? { ...job, stage: 'shipped' as const } : other)),
    shipped: world.shipped + 1,
  }
}

export function count(world: World) {
  const open = world.jobs.filter(isOpen)
  const review = open.filter((job) => job.stage === 'review').length
  return { agents: open.length - review, review, shipped: world.shipped }
}
