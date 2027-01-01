import { describe, expect, it } from 'vite-plus/test'
import { advance, leg, soles, stance, walkTo } from '../../src/world/walk'

const body = { thigh: 0.42, shin: 0.41, sole: 0.08, heel: 0.07, ball: 0.14 }

describe('the walk', () => {
  it('keeps the carrying foot on its spot', () => {
    for (const effort of [0.6, 1, 1.25]) {
      let phase = 0.01
      let worst = 0
      for (let i = 0; i < 400; i++) {
        const now = stance(phase, effort, body)
        const next = advance(phase, 0.008, effort, body)
        // Weight may pass to another end of a sole inside a step. Then there is nothing to compare.
        const then = stance(next, effort, body)
        phase = next
        if (then.side !== now.side || then.end !== now.end) continue
        const same = soles(leg(next + now.side / 2, effort), body)[now.end]!
        worst = Math.max(worst, Math.abs(0.008 - (now.ahead - same.ahead)))
      }
      expect(worst).toBeLessThan(0.004)
    }
  })

  it('takes steps of a human length', () => {
    let phase = 0
    let metres = 0
    let last = 0
    while (metres < 20) {
      phase = advance(phase, 0.02, 1, body)
      metres += 0.02
      if (phase < 0.5 && last >= 0.5) break
      last = phase
    }
    expect(metres).toBeGreaterThan(0.9)
    expect(metres).toBeLessThan(1.6)
  })

  it('arrives, stops and stays', () => {
    let walker = { x: 0, speed: 0, facing: 0 }
    for (let i = 0; i < 30 * 8; i++) walker = walkTo(walker, 6, 1 / 30)
    expect(walker).toEqual({ x: 6, speed: 0, facing: 0 })
  })

  it('comes in from the side when the picture has moved on without him', () => {
    const walker = walkTo({ x: 0, speed: 0, facing: 0 }, 40, 1 / 30, 5)
    expect(walker.x).toBeCloseTo(35, 1)
    expect(walker.facing).toBe(1)
  })
})
