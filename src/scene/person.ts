import { Bone, Euler, MathUtils, Quaternion, Skeleton, SkinnedMesh, Texture, Vector3 } from 'three'
import type { BufferGeometry, Object3D } from 'three'
import { advance, leg, soles } from '../world/walk'
import type { Body } from '../world/walk'
import type { Bone as BoneData } from './load'
import { actorMaterial } from './material'
import type { Light } from './material'

/** What his hands are for at the moment. */
export type Gesture = 'rest' | 'show' | 'wave' | 'stamp' | 'think'

export type Mood = {
  /** Metres moved along the hall in this frame, and the speed. */
  moved: number
  speed: number
  /** Where his body faces, and where his eyes should go, as turns about the upright axis. */
  turn: number
  look: number
  nod: number
  gesture: Gesture
  /** Which hand shows: the one nearer to the thing. 1 is his left. */
  side: 1 | -1
}

const X = new Vector3(1, 0, 0)
const Y = new Vector3(0, 1, 0)
const Z = new Vector3(0, 0, 1)

/** A weight on a spring. Cloth, hair and the badge lag behind him and settle. */
class Spring {
  at = 0
  speed = 0
  constructor(
    private stiff: number,
    private drag: number,
  ) {}
  step(goal: number, dt: number) {
    // Small steps, or a slow frame would throw the cloth over his head.
    for (let left = dt; left > 1e-5; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120)
      this.speed += ((goal - this.at) * this.stiff - this.speed * this.drag) * h
      this.at += this.speed * h
    }
    return this.at
  }
}

export class Person {
  mesh: SkinnedMesh
  body: Body
  private bones: Record<string, Bone> = {}
  private rest: Record<string, Vector3> = {}
  private phase = 0
  /** 0 standing, 1 walking. */
  private stride = 0
  private time = 0
  private lastSpeed = 0
  private hipHeight: number
  private arm = {
    L: {
      drop: 0,
      hinge: new Vector3(),
      way: new Vector3(),
      low: new Vector3(),
      grip: new Vector3(),
    },
    R: {
      drop: 0,
      hinge: new Vector3(),
      way: new Vector3(),
      low: new Vector3(),
      grip: new Vector3(),
    },
  }
  private pose = { show: 0, wave: 0, stamp: 0, think: 0, side: 1, look: 0, nod: 0 }
  private loose = {
    hemL: new Spring(90, 8),
    hemR: new Spring(90, 8),
    back: new Spring(80, 7),
    sway: new Spring(70, 6),
    badge: new Spring(75, 3.4),
    badgeSide: new Spring(75, 3.2),
    hairL: new Spring(160, 9),
    hairR: new Spring(150, 8),
  }

  constructor(shape: BufferGeometry, data: Array<BoneData>, map: Texture, light: Light) {
    const list = data.map(([name, parent, x, y, z]) => {
      const bone = new Bone()
      bone.name = name
      this.bones[name] = bone
      this.rest[name] = new Vector3(x, y, z)
      const up = parent < 0 ? null : data[parent]!
      bone.position.set(x - (up?.[2] ?? 0), y - (up?.[3] ?? 0), z - (up?.[4] ?? 0))
      return bone
    })
    data.forEach(([, parent], k) => parent >= 0 && list[parent]!.add(list[k]!))
    this.mesh = new SkinnedMesh(shape, actorMaterial(map, light))
    this.mesh.add(list[0]!)
    this.mesh.updateMatrixWorld(true)
    this.mesh.bind(new Skeleton(list))
    this.mesh.frustumCulled = false

    const { rest } = this
    const thigh = rest['thigh.L']!.distanceTo(rest['shin.L']!)
    const shin = rest['shin.L']!.distanceTo(rest['foot.L']!)
    this.body = { thigh, shin, sole: rest['foot.L']!.y, heel: 0.07, ball: 0.15 }
    this.hipHeight = rest.hips!.y
    for (const s of ['L', 'R'] as const) {
      const way = rest[`fore.${s}`]!.clone().sub(rest[`arm.${s}`]!).normalize()
      const low = rest[`hand.${s}`]!.clone().sub(rest[`fore.${s}`]!).normalize()
      // The fingers close toward the palm, which faces down in the pose he was built in.
      const tip = rest[`tips.${s}`]!.clone().sub(rest[`fing.${s}`]!).normalize()
      const grip = tip.cross(new Vector3(0, -1, 0)).normalize()
      // How far the arm stands out at rest, and the elbow's axis seen from there.
      const out = Math.atan2(way.x, -way.y)
      this.arm[s] = {
        drop: -out,
        hinge: new Vector3(-1, 0, 0).applyAxisAngle(Z, out),
        way,
        low,
        grip,
      }
    }
  }

  /** A part of him in the hall, for a label or a thing in his hand. */
  part(name: string): Object3D {
    return this.bones[name]!
  }

  update(mood: Mood, dt: number, still: boolean) {
    const { bones, pose, body } = this
    const quick = still ? 1 : 1 - Math.exp(-dt * 9)
    this.time += dt
    const t = this.time

    // ---- legs
    const walking = Math.abs(mood.speed) > 0.05
    const effort = MathUtils.clamp(0.55 + Math.abs(mood.speed) * 0.3, 0.6, 1.28)
    if (walking) this.phase = advance(this.phase, mood.moved, effort, body)
    this.stride = MathUtils.damp(this.stride, walking ? 1 : 0, walking ? 10 : 8, dt)
    if (still) this.stride = 0
    const s = this.stride
    const breath = still ? 0 : Math.sin(t * 1.6)
    const sway = still ? 0 : Math.sin(t * 0.55) * (1 - s)

    let lowest = 0
    for (const [name, half] of [
      ['L', 0],
      ['R', 0.5],
    ] as const) {
      const step = leg(this.phase + half, effort)
      // Standing: weight on one leg, the other a little forward and loose.
      const idle =
        name === 'L'
          ? { hip: 0.1, knee: 0.14, ankle: 0.04 }
          : { hip: -0.02, knee: 0.02, ankle: 0.04 }
      const now = {
        hip: MathUtils.lerp(idle.hip, step.hip, s),
        knee: MathUtils.lerp(idle.knee, step.knee, s),
        ankle: MathUtils.lerp(idle.ankle, step.ankle, s),
      }
      const [heel, ball] = soles(now, body)
      lowest = Math.max(lowest, heel.down, ball.down)
      const out = name === 'L' ? 1 : -1
      // The rest pose stands with its feet apart. People walk on nearly one line.
      const together = MathUtils.lerp(-0.07, -0.135, s) * out
      bones[`thigh.${name}`]!.quaternion.setFromEuler(
        new Euler(-now.hip, MathUtils.lerp(0.12, 0.02, s) * out, together),
      )
      bones[`shin.${name}`]!.quaternion.setFromAxisAngle(X, now.knee)
      bones[`foot.${name}`]!.quaternion.setFromEuler(new Euler(-now.ankle, 0, -together * 0.8))
      // Toes bend while the heel is up.
      const foot = now.hip - now.knee + now.ankle
      bones[`toe.${name}`]!.quaternion.setFromAxisAngle(X, Math.min(0, foot * 0.8))
    }
    const wave = Math.PI * 2 * this.phase
    const reach = this.rest['thigh.L']!.y - this.hipHeight
    bones.hips!.position.set(
      sway * 0.012 + Math.cos(wave + 0.5) * 0.014 * s,
      lowest - reach,
      this.rest.hips!.z,
    )
    bones.hips!.quaternion.setFromEuler(
      new Euler(0.03 * s, Math.cos(wave) * 0.09 * s, Math.sin(wave) * 0.035 * s + sway * 0.02),
    )

    // ---- trunk and head
    const ease = (now: number, goal: number) => now + (goal - now) * quick
    pose.show = ease(pose.show, mood.gesture === 'show' ? 1 - s : 0)
    pose.wave = ease(pose.wave, mood.gesture === 'wave' ? 1 : 0)
    pose.think = ease(pose.think, mood.gesture === 'think' ? 1 - s : 0)
    pose.stamp = still ? 0 : MathUtils.damp(pose.stamp, mood.gesture === 'stamp' ? 1 : 0, 14, dt)
    pose.side = ease(pose.side, mood.side)
    pose.look = ease(pose.look, MathUtils.clamp(mood.look, -1.25, 1.25))
    pose.nod = ease(pose.nod, mood.nod)
    bones.spine!.quaternion.setFromEuler(
      new Euler(
        0.03 + 0.05 * s + pose.stamp * 0.16,
        -Math.cos(wave) * 0.08 * s + pose.look * 0.1,
        -sway * 0.03,
      ),
    )
    bones.chest!.quaternion.setFromEuler(
      new Euler(breath * 0.012 - 0.02, -Math.cos(wave) * 0.08 * s + pose.look * 0.14, -sway * 0.02),
    )
    bones.neck!.quaternion.setFromEuler(new Euler(0.04 + pose.nod * 0.4, pose.look * 0.3, 0))
    bones.head!.quaternion.setFromEuler(
      new Euler(
        -0.02 - breath * 0.006 + pose.nod * 0.6 + pose.stamp * 0.25,
        pose.look * 0.46,
        pose.look * -0.05 + pose.think * 0.08 * pose.side,
      ),
    )

    // ---- arms
    for (const [name, out, swing] of [
      ['L', 1, -1],
      ['R', -1, 1],
    ] as const) {
      const { drop, hinge, way, low, grip } = this.arm[name]
      const near = Math.max(0, pose.side * out)
      const up = pose.show * near
      const hail = name === 'R' ? pose.wave : 0
      const press = name === 'R' ? pose.stamp : 0
      const chin = name === 'R' ? pose.think : 0
      const pace = Math.cos(wave) * swing * 0.36 * s * effort
      const lift = pace + 0.03 + up * 0.55 + chin * 0.5 + press * 0.95 + hail * 0.25
      const open = 0.06 + 0.03 * s + up * 0.62 + hail * 1.2 + breath * 0.006
      const arm = new Quaternion().setFromAxisAngle(X, -lift)
      arm.multiply(new Quaternion().setFromAxisAngle(Z, drop + open * out))
      // To wave, the whole arm turns about itself, so the elbow bends upward.
      if (hail) arm.multiply(new Quaternion().setFromAxisAngle(way, hail * -1.45 * out))
      bones[`arm.${name}`]!.quaternion.copy(arm)
      bones[`clav.${name}`]!.quaternion.setFromAxisAngle(Z, (hail * 0.22 + up * 0.06) * out)
      const bend =
        0.1 +
        (0.2 + Math.max(0, pace) * 0.45) * s +
        up * 0.35 +
        chin * 1.75 +
        press * 0.35 +
        hail * (0.95 + (still ? 0 : Math.sin(t * 7.5) * 0.28))
      const fore = new Quaternion().setFromAxisAngle(hinge, bend)
      // At rest the palms face the legs, not the visitor.
      const palm = (1 - Math.max(up, hail, chin)) * -0.45 * out
      fore.multiply(new Quaternion().setFromAxisAngle(low, palm * 0.45))
      if (chin) fore.premultiply(new Quaternion().setFromAxisAngle(Y, chin * 0.7))
      bones[`fore.${name}`]!.quaternion.copy(fore)
      const curl = 0.42 * (1 - up * 0.8) * (1 - hail * 0.9) + chin * 0.5
      bones[`fing.${name}`]!.quaternion.setFromAxisAngle(grip, curl)
      bones[`tips.${name}`]!.quaternion.setFromAxisAngle(grip, curl * 1.2)
      bones[`hand.${name}`]!.quaternion.setFromAxisAngle(hinge, -0.08 + up * 0.1).multiply(
        new Quaternion().setFromAxisAngle(low, palm * 0.55),
      )
    }

    // ---- what hangs on him
    if (!still) {
      const { loose } = this
      const push = MathUtils.clamp((mood.speed - this.lastSpeed) / Math.max(dt, 1 / 120), -12, 12)
      this.lastSpeed = mood.speed
      const stepL = leg(this.phase, effort).hip * s
      const stepR = leg(this.phase + 0.5, effort).hip * s
      const wind = Math.abs(mood.speed) * 0.07
      const swing = Math.abs(push) * 0.02 * Math.sign(push * mood.speed || 1)
      const bounce = Math.sin(wave * 2) * 0.05 * s
      bones['hem.L']!.quaternion.setFromEuler(
        new Euler(
          loose.hemL.step(-Math.max(0, stepL) * 0.5 + wind * 0.4 + swing, dt),
          0,
          0.03 + bounce * 0.5,
        ),
      )
      bones['hem.R']!.quaternion.setFromEuler(
        new Euler(
          loose.hemR.step(-Math.max(0, stepR) * 0.5 + wind * 0.4 + swing, dt),
          0,
          -0.03 - bounce * 0.5,
        ),
      )
      bones.back!.quaternion.setFromEuler(
        new Euler(
          loose.back.step(wind * 1.3 + swing + bounce, dt),
          0,
          loose.sway.step(Math.cos(wave) * 0.08 * s, dt),
        ),
      )
      bones.badge!.quaternion.setFromEuler(
        new Euler(
          loose.badge.step(swing * 1.6 + bounce * 1.6 - 0.05, dt),
          0,
          loose.badgeSide.step(Math.cos(wave) * 0.3 * s, dt),
        ),
      )
      bones['fringe.L']!.quaternion.setFromEuler(
        new Euler(loose.hairL.step(wind * 0.5 + bounce * 1.1, dt), 0, 0),
      )
      bones['fringe.R']!.quaternion.setFromEuler(
        new Euler(loose.hairR.step(wind * 0.5 + bounce * 1.2, dt), 0, 0),
      )
    }
  }

  /** How far the loose things are from rest. The tests ask, so the physics cannot quietly stop. */
  get settling() {
    return Object.values(this.loose).reduce((sum, spring) => sum + Math.abs(spring.speed), 0)
  }
}
