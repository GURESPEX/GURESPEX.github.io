import { describe, expect, it } from 'vite-plus/test'
import { jobs, projects, skills } from '../../src/data/cv'
import hall from '../../src/world/hall.json'
import { PADS, SIZE } from '../../src/world/line'
import { laneAt, placeAt, POINTS, scrollFor, STOPS } from '../../src/world/tour'

const holds = STOPS.map((id, k) => ({ id, from: k * 1000, to: k * 1000 + 600 }))

describe('the tour', () => {
  it('has a thing in the hall for every line it talks about', () => {
    jobs.forEach((job, k) => {
      expect(POINTS[`job-${k}` as 'job-0']).toHaveLength(job.points.length)
    })
    expect(POINTS.projects).toHaveLength(projects.length)
    expect(POINTS.skills).toHaveLength(skills.length)
  })

  it('takes him behind the robots for as long as he is by their line, and never through them', () => {
    const line = [PADS[0]! - 1, PADS.at(-1)! + 1]
    for (let x = hall.stops.hero; x <= hall.stops.contact; x += 0.02) {
      if (x > line[0]! && x < line[1]!) {
        expect(laneAt(x)).toBeLessThan(hall.line.z - SIZE.robot - 0.25)
      }
      expect(Math.abs(laneAt(x + 0.02) - laneAt(x))).toBeLessThan(0.02)
    }
    for (const stop of STOPS) {
      for (const { him } of POINTS[stop]) {
        expect(laneAt(him)).toBeCloseTo(stop === 'method' ? hall.behind : hall.lane)
      }
    }
  })

  it('moves on without a jump, and the robot on the route never goes back', () => {
    let before = placeAt(holds, 0)
    expect(before.route).toBe(0)
    for (let y = 2; y <= 9600; y += 2) {
      const now = placeAt(holds, y)
      expect(Math.abs(now.x - before.x)).toBeLessThan(0.2)
      // Only his goal: the walk to it is smoothed once more. The last step, to the desk, is the longest.
      expect(Math.abs(now.him - before.him)).toBeLessThan(0.25)
      expect(now.route).toBeGreaterThanOrEqual(before.route - 1e-9)
      expect(now.route - before.route).toBeLessThan(0.01)
      before = now
    }
    expect(before.route).toBe(1)
  })

  it('goes where it is told: the scroll for a thing shows that thing', () => {
    STOPS.forEach((id, stop) =>
      POINTS[id].forEach((thing, point) => {
        const now = placeAt(holds, scrollFor(holds, id, point))
        expect(now).toMatchObject({ stop, point, x: thing.x, him: thing.him })
      }),
    )
  })

  it('holds at both ends of the page', () => {
    expect(placeAt(holds, -500).stop).toBe(0)
    expect(placeAt(holds, 99999).stop).toBe(STOPS.length - 1)
  })
})
