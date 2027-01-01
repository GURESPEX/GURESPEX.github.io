import { Color, Group, MathUtils, Mesh, Vector4 } from 'three'
import type { BufferGeometry, Texture } from 'three'
import type { Feeling } from '../world/line'
import type { Pack } from './load'
import { actorMaterial, noLight } from './material'
import type { Light } from './material'

export type Kit = { pack: Pack; shapes: Map<string, BufferGeometry>; map: Texture }

/** A picture's place in the atlas, for a material that can change its picture. */
export function rectOf({ pack }: Kit, name: string) {
  const [x, y, w, h] = pack.rects![name]!
  const size = pack.size!
  return new Vector4(x / size, y / size, w / size, h / size)
}

const LIGHTS: Record<Feeling, string> = {
  open: '#8fe8ff',
  focus: '#ffc46b',
  think: '#b9a4ff',
  happy: '#7dffb0',
  sad: '#ff9a4d',
  surprise: '#ff6a5c',
  sleep: '#4d6a86',
}

/** One agent. The parts hang on each other the way art/robot.py lists them. */
export class Robot {
  root = new Group()
  light: Light = noLight()
  heading = 0
  private parts = new Map<string, Mesh>()
  private tread = { L: 0, R: 0 }
  private time = Math.random() * 20
  private hop = 0
  private shown = { tilt: 0, look: 0, up: 0, arms: 0, face: '' }

  constructor(
    private kit: Kit,
    color: string,
    role: number,
  ) {
    const tint = new Color(color).convertLinearToSRGB()
    for (const mesh of kit.pack.meshes.filter((one) => one.group === 'robot')) {
      const rect = mesh.name.startsWith('screen')
        ? rectOf(kit, 'eye-open')
        : mesh.name.startsWith('track') && !mesh.name.endsWith('Wheels')
          ? rectOf(kit, 'tread')
          : undefined
      const glow =
        mesh.name.startsWith('screen') || mesh.name === 'beacon'
          ? 1
          : mesh.name === 'badge'
            ? 0.4
            : 0
      const part = new Mesh(
        kit.shapes.get(mesh.name)!,
        actorMaterial(kit.map, this.light, { tint, rect, glow }),
      )
      part.position.set(...mesh.pivot!)
      part.name = mesh.name
      this.parts.set(mesh.name, part)
      if (mesh.parent) this.parts.get(mesh.parent)!.add(part)
      else this.root.add(part)
    }
    // Every chest carries the picture of its job. The model has the first one.
    const shape = kit.shapes.get('badge')!.clone()
    const uv = shape.getAttribute('uv').clone()
    const from = rectOf(kit, 'badge0')
    const to = rectOf(kit, `badge${role}`)
    for (let i = 0; i < uv.count; i++)
      uv.setXY(i, uv.getX(i) - from.x + to.x, uv.getY(i) - from.y + to.y)
    shape.setAttribute('uv', uv)
    this.parts.get('badge')!.geometry = shape
  }

  private material(name: string) {
    return this.parts.get(name)!.material as ReturnType<typeof actorMaterial>
  }

  /** The visitor touched it. */
  poke() {
    this.hop = 1
  }

  update(
    state: {
      x: number
      z: number
      moved: number
      turn: number
      feeling: Feeling
      holding: number
      look: number
    },
    dt: number,
    still: boolean,
  ) {
    const { shown } = this
    this.time += still ? 0 : dt
    const t = this.time
    const quick = still ? 1 : 1 - Math.exp(-dt * 8)

    // It turns on the spot like a tracked thing: one belt forward, one back.
    const gap =
      MathUtils.euclideanModulo(state.turn - this.heading + Math.PI, Math.PI * 2) - Math.PI
    const turned = still ? gap : MathUtils.clamp(gap, -4.2 * dt, 4.2 * dt)
    this.heading += turned
    const run = Math.abs(state.moved)
    this.tread.L += run * 3.4 + turned * 0.7
    this.tread.R += run * 3.4 - turned * 0.7
    this.material('trackL').uniforms.uShift!.value.x = -this.tread.L
    this.material('trackR').uniforms.uShift!.value.x = -this.tread.R

    this.hop = Math.max(0, this.hop - dt * 2.4)
    const jump = Math.sin(this.hop * Math.PI) * 0.16
    const rattle = run > 0.0005 && !still ? Math.sin(t * 38) * 0.003 : 0
    this.root.position.set(state.x, jump, state.z)
    this.root.rotation.y = this.heading

    const feeling = this.hop > 0 ? 'surprise' : state.feeling
    const asleep = feeling === 'sleep'
    const happy = feeling === 'happy'
    const body = this.parts.get('body')!
    const neck = this.parts.get('neck')!
    const head = this.parts.get('head')!
    // It sinks when it sleeps and stands tall when surprised.
    shown.up +=
      ((asleep ? -0.07 : feeling === 'surprise' ? 0.06 : feeling === 'sad' ? -0.04 : 0) -
        shown.up) *
      quick
    body.position.y = 0.25 + rattle + (happy && !still ? Math.abs(Math.sin(t * 9)) * 0.022 : 0)
    body.rotation.x = still ? 0 : MathUtils.clamp(run * 1.4, 0, 0.06)
    neck.position.y = 0.335 + shown.up
    const tilt =
      feeling === 'think'
        ? 0.2
        : feeling === 'sad'
          ? -0.1
          : happy && !still
            ? Math.sin(t * 9) * 0.1
            : 0
    shown.tilt += (tilt - shown.tilt) * quick
    shown.look += (MathUtils.clamp(state.look, -1, 1) - shown.look) * quick
    const scan =
      feeling === 'focus' || feeling === 'think'
        ? Math.sin(t * 2.1) * 0.16
        : Math.sin(t * 0.7) * 0.05
    head.rotation.set(
      asleep
        ? 0.35
        : feeling === 'focus'
          ? 0.24
          : feeling === 'sad'
            ? 0.18
            : feeling === 'surprise'
              ? -0.14
              : 0.02,
      shown.look + (still ? 0 : scan),
      shown.tilt,
    )
    // The two eyes lean in and out: most of a mood is in there.
    const lean = {
      sad: 0.24,
      happy: -0.14,
      surprise: -0.2,
      think: 0.06,
      focus: -0.1,
      sleep: 0.1,
      open: 0,
    }[feeling]
    this.parts.get('eyeL')!.rotation.z = lean
    this.parts.get('eyeR')!.rotation.z = -lean

    const blink = !still && !asleep && !happy && t % 3.7 < 0.12
    const face = `eye-${blink ? 'blink' : feeling}`
    if (face !== shown.face) {
      const rect = rectOf(this.kit, face)
      for (const name of ['screenL', 'screenR'])
        (this.material(name).uniforms.uRect!.value as Vector4).copy(rect)
      shown.face = face
    }
    // Uniform colours are written in display space, like the textures.
    const lamp = this.material('beacon').uniforms.uShine!.value as Color
    lamp.set(LIGHTS[feeling]).convertLinearToSRGB()
    if (!still && (feeling === 'surprise' || feeling === 'sad') && t % 0.6 < 0.3)
      lamp.multiplyScalar(0.35)

    shown.arms += (state.holding - shown.arms) * (still ? 1 : 1 - Math.exp(-dt * 7))
    for (const [name, out] of [
      ['armL', 1],
      ['armR', -1],
    ] as const) {
      const arm = this.parts.get(name)!
      const wave = happy && !state.holding && !still ? -1.1 + Math.sin(t * 11 + out) * 0.3 : 0
      const work = feeling === 'focus' && !still ? Math.sin(t * 8 + out * 1.4) * 0.12 : 0
      arm.rotation.x = MathUtils.lerp(0.9 + wave, -0.02 + work, shown.arms)
      arm.rotation.y = out * MathUtils.lerp(0, 0.1, shown.arms)
    }
  }
}
