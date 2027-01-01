import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import {
  BoxGeometry,
  CircleGeometry,
  Group,
  MathUtils,
  Mesh,
  NearestFilter,
  LinearMipmapLinearFilter,
  Object3D,
  PerspectiveCamera,
  Plane,
  PlaneGeometry,
  Raycaster,
  RepeatWrapping,
  Texture,
  TextureLoader,
  Vector2,
  Vector3,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { HANDOVER } from '../world/jobs'
import type { Stage as JobStage } from '../world/jobs'
import { BELT_SECONDS, floor, REVIEW_SECONDS, useFloor } from '../world/store'
import { createDissolve } from './dissolve'
import { createMaterial, createShadow, resolution } from './material'
import { POSES, SHOTS } from './shots'
import type { Shot } from './shots'
import { readLayout, readScroll, view } from './view'

const FRAME = 1 / 30
const COUNTER = { x: 0, y: 0.925, z: 0.62 }
/** Where a job is read: beside the figure, within reach. */
const READING = { x: 0.44, z: 0.52 }
const GATE = { x: 4.9, scale: 1 }
/** On the first screen, and on the floor of a phone, the door is closer and smaller, as on a film set: one picture holds the whole line. */
const GATE_NEAR = { x: 2.2, scale: 0.8 }

// The review, by the second. A job is lifted onto the counter, the camera cuts in, he reads,
// nods twice, stamps it, and it leaves. Head angles are held poses, as on the console.
const CUT_IN = 0.45
const STAMP = 2.9
// After it: a moment on the orange crate, then the door until the shutter is down again.
const HOLD = 0.85
const DOOR_UNTIL = 3.5
/** A new job is shown on the floor this long before the camera goes back to the counter. */
const SHOW = 1.2
/** Seconds without a job before the next one comes by itself on the first screen. */
const REST = 5
/** Where the job on the first screen lies: beside the belt, so the agent carries it along the counter. */
const INTRO: [number, number] = [1.25, 1.7]
const HEAD: Array<[from: number, pitch: number]> = [
  [0, 0.28],
  [1.4, -0.14],
  [1.65, 0.36],
  [1.95, -0.14],
  [2.2, 0.36],
  [2.55, 0.16],
  [STAMP + 0.12, -0.08],
]
/** With motion off the scene is a row of still pictures, this many seconds apart. */
const BEAT = 0.6
const headAt = (seconds: number) => HEAD.findLast(([from]) => from <= seconds)![1]

const RACKS: Array<[number, number, number]> = [
  ...[-5.4, -4.6, -3.8, -3.0, -2.2, 1.2, 2.0, 2.8, 5.2, 6.0].map((x): [number, number, number] => [
    x,
    -3.2,
    0,
  ]),
  ...[-6.6, -4.4, -3.6, -0.4, 0.4, 3.4, 4.2, 7.0].map((x): [number, number, number] => [
    x,
    -6.4,
    0,
  ]),
  [-6.9, -1.4, Math.PI / 2],
  [-6.9, -0.6, Math.PI / 2],
]
const MASTS: Array<[number, number]> = [
  [-1.0, -4.6],
  [3.6, -4.8],
  [-5.6, 3.0],
  [7.4, -1.6],
]

function usePixelTexture(url: string, repeat = false): Texture {
  const texture = useLoader(TextureLoader, url)
  return useMemo(() => {
    texture.magFilter = NearestFilter
    // What is far away is averaged, or the signs lose strokes. Close up every texel stays a square.
    texture.minFilter = LinearMipmapLinearFilter
    texture.flipY = false
    if (repeat) texture.wrapS = texture.wrapT = RepeatWrapping
    texture.needsUpdate = true
    return texture
  }, [texture, repeat])
}

const damp = MathUtils.damp

function Floor({ still, onReady }: { still: boolean; onReady: () => void }) {
  const { scene: models } = useLoader(GLTFLoader, '/world/models.glb')
  const page = usePixelTexture('/world/page.png')
  const tile = usePixelTexture('/world/floor.png', true)
  const { camera, gl, scene, size, invalidate } = useThree()
  const { paused } = useFloor()

  const parts = useMemo(() => {
    const material = createMaterial(page)
    const shadow = createShadow()
    const root = new Group()

    const take = (name: string) => {
      const object = models.getObjectByName(name)!.clone(true)
      object.traverse((child) => {
        if (child instanceof Mesh) child.material = material
      })
      object.position.set(0, 0, 0)
      return object
    }
    const put = (object: Object3D, x: number, y: number, z: number, turn = 0) => {
      object.position.set(x, y, z)
      object.rotation.y = turn
      root.add(object)
      return object
    }
    const disc = (radius: number) => {
      const mesh = new Mesh(new CircleGeometry(radius, 8), shadow)
      mesh.rotation.x = -Math.PI / 2
      mesh.position.y = 0.012
      return mesh
    }

    // One metre squares: the bent textures need many small faces to stay readable.
    const ground = new Mesh(
      new PlaneGeometry(44, 44, 44, 44),
      createMaterial(tile, { affine: 0.6, lit: false, repeat: 22 }),
    )
    ground.rotation.x = -Math.PI / 2
    root.add(ground)

    // Left of the figure stays open in the first shot, because the name stands there.
    const aside = new Group()
    root.add(aside)
    for (const [x, z, turn] of RACKS) {
      const rack = put(take('rack'), x, 0, z, turn)
      if (x < 1) aside.add(rack)
    }
    for (const [x, z] of MASTS) {
      const mast = put(take('mast'), x, 0, z)
      if (x < 1) aside.add(mast)
    }
    const line = new Group()
    root.add(line)
    line.add(
      put(take('counter'), COUNTER.x, 0, COUNTER.z),
      put(take('belt'), 2.6, 0, COUNTER.z),
      put(take('belt'), 6.6, 0, COUNTER.z),
    )
    put(take('desk'), -4.4, 0, 1, Math.PI / 2)
    const door = new Group()
    const shutter = take('shutter')
    shutter.position.y = 2.3
    door.add(take('gate'), shutter)
    put(door, GATE.x, 0, COUNTER.z, -Math.PI / 2 + 0.42)

    const figure = take('figure')
    figure.add(disc(0.42))
    root.add(figure)

    const units = floor.world.units.map(() => {
      const unit = take('unit')
      unit.add(disc(0.34))
      root.add(unit)
      return {
        object: unit,
        left: unit.getObjectByName('unitLegL')!,
        right: unit.getObjectByName('unitLegR')!,
        pace: 0,
        x: 0,
        z: 0,
      }
    })

    // Enough crates for a full floor and the one on its way out.
    /** A block in one color of the texture page, at `u`, `v` on its 256 by 256 plan. */
    const block = (size: [number, number, number], y: number, u: number, v: number) => {
      const mesh = new Mesh(new BoxGeometry(...size), material)
      const uv = mesh.geometry.getAttribute('uv')
      for (let i = 0; i < uv.count; i++) uv.setXY(i, u / 256, v / 256)
      mesh.position.y = y
      return mesh
    }
    const foreL = figure.getObjectByName('foreL')!
    const stamp = new Group()
    stamp.add(
      block([0.09, 0.035, 0.09], -0.085, 134, 163),
      block([0.035, 0.09, 0.035], -0.03, 146, 168),
    )
    // Flat on the crate when the arm is down.
    stamp.position.y = -0.3
    stamp.rotation.x = 1.4
    foreL.add(stamp)

    const crates = Array.from({ length: 8 }, () => {
      const open = take('job')
      const done = take('jobOk')
      const crate = new Group()
      crate.add(open, done, disc(0.24))
      root.add(crate)
      return { crate, open, done }
    })

    return {
      root,
      aside,
      line,
      door,
      shutter,
      figure,
      units,
      crates,
      torso: figure.getObjectByName('torso')!,
      head: figure.getObjectByName('head')!,
      armL: figure.getObjectByName('armL')!,
      armR: figure.getObjectByName('armR')!,
      foreL,
      stamp,
      foreR: figure.getObjectByName('foreR')!,
    }
  }, [models, page, tile])

  const memory = useRef({
    shot: '',
    time: 0,
    idle: 0,
    after: 9,
    show: 0,
    nextId: 1,
    since: 0,
    look: 0.5,
    hello: 0,
    attend: 0,
    yaw: 0,
    pitch: 0,
    ready: false,
    beat: false,
    leaving: new Map<number, number>(),
    ages: new Map<number, number>(),
    dissolve: null as ReturnType<typeof createDissolve> | null,
  })

  useEffect(() => {
    const dissolve = createDissolve(gl.domElement)
    memory.current.dissolve = dissolve
    return () => dissolve.remove()
  }, [gl])

  // Thirty pictures a second, as the console aimed for. Without motion, one each beat while a job is on its way.
  useEffect(() => {
    let handle = 0
    let last = 0
    const loop = (now: number) => {
      handle = requestAnimationFrame(loop)
      if (now - last < (still ? BEAT : FRAME) * 1000 - 4) return
      last = now
      if (paused || (still && !floor.busy && memory.current.after > DOOR_UNTIL)) return
      memory.current.beat = true
      invalidate()
    }
    handle = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(handle)
  }, [still, paused, invalidate])

  useEffect(() => {
    const onScroll = () => {
      readScroll()
      if (still || paused) invalidate()
    }
    const onPointer = (event: PointerEvent) => {
      view.pointerX = (event.clientX / window.innerWidth) * 2 - 1
      view.pointerY = 1 - (event.clientY / window.innerHeight) * 2
      view.pointed = true
    }
    const onClick = (event: MouseEvent) => {
      // Only where the floor is the subject. Elsewhere a stray click would give a job nobody sees.
      if (view.shot !== 'method') return
      const target = event.target as Element
      if (target.closest('[data-solid], a, button') || window.getSelection()?.toString()) return
      const pointer = new Vector2(
        (event.clientX / window.innerWidth) * 2 - 1,
        1 - (event.clientY / window.innerHeight) * 2,
      )
      const ray = new Raycaster()
      ray.setFromCamera(pointer, camera)
      const hit = ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), 0), new Vector3())
      // In a close shot the floor under the pointer is not the floor the job lands on.
      if (memory.current.shot !== 'method') floor.give()
      else if (hit) floor.drop(hit.x, hit.z)
      if (still || paused) invalidate()
    }
    const onResize = () => {
      readLayout()
      onScroll()
    }
    onResize()
    // The words change height when the fonts arrive, and the figure has to make room.
    const text = document.querySelector('.hero-text')
    const watcher = new ResizeObserver(() => {
      readLayout()
      if (still || paused) invalidate()
    })
    if (text) watcher.observe(text)
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    window.addEventListener('pointermove', onPointer, { passive: true })
    window.addEventListener('click', onClick)
    return () => {
      watcher.disconnect()
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onResize)
      window.removeEventListener('pointermove', onPointer)
      window.removeEventListener('click', onClick)
    }
  }, [camera, invalidate, still, paused])

  useFrame((_, delta) => {
    const m = memory.current
    // A tab that slept must not wake up a minute ahead. A picture drawn because of a scroll takes no time.
    const dt = paused ? 0 : still ? (m.beat ? BEAT : 0) : Math.min(delta, 0.1)
    m.beat = false
    m.time += dt
    resolution.set(gl.domElement.width, gl.domElement.height)

    // The floor is the visitor's: the jobs of the first screen stay there.
    if (view.shot === 'method' && !floor.visited && floor.world.nextId > 1) {
      floor.clear()
      m.after = DOOR_UNTIL
      m.ages.clear()
      m.leaving.clear()
    }
    floor.tick(dt)
    const { world } = floor
    // The first screen shows the work again and again, until the visitor gives a job.
    m.idle = floor.busy || view.shot !== 'hero' ? 0 : m.idle + dt
    if (!still && !floor.visited && m.idle > (world.nextId === 1 ? 0.8 : REST)) {
      m.idle = 0
      floor.drop(...INTRO, false)
    }

    m.show = Math.max(0, m.show - dt)
    if (world.nextId !== m.nextId) {
      m.nextId = world.nextId
      m.show = SHOW
    }

    // The camera moves in while a job is read, and stays to see it leave.
    const read = floor.review * REVIEW_SECONDS
    m.after = read > CUT_IN ? 0 : m.after + dt
    const close = read > CUT_IN || m.after < HOLD
    const out = m.after < DOOR_UNTIL
    const inside = close ? 'review' : out ? 'door' : 'method'
    const name = view.shot !== 'method' ? view.shot : m.show > 0 ? 'method' : inside
    const cut = m.shot !== name
    m.since = cut ? 0 : m.since + dt
    if (cut) {
      if (m.shot && !still && !paused) {
        gl.render(scene, camera)
        m.dissolve?.start(gl.domElement, close || out ? 8 : undefined)
      }
      m.shot = name
      document.documentElement.dataset.picture = name
    }
    const shot: Shot = SHOTS[name]
    // Nothing dark behind his head in the close shot.
    parts.aside.visible = name !== 'hero' && name !== 'review'

    // Camera: fixed, with a slow drift that follows the scroll.
    const lens = camera as PerspectiveCamera
    const portrait = size.width / size.height < 0.9
    const near = name === 'hero' || (portrait && name === 'method')
    const gateAt = near ? GATE_NEAR : GATE
    parts.door.position.x = gateAt.x
    parts.door.scale.setScalar(gateAt.scale)
    const frame = portrait ? shot.tall : shot.wide
    // On tall screens the page ends on him and his desk, without half a sign beside him.
    const alone = portrait && name === 'contact'
    parts.line.visible = !alone
    // Over his shoulder only a corner of the counter would show, below the words.
    parts.line.children[0]!.visible = name !== 'door'
    let { fov } = frame
    let lift = frame.shift[1]
    /** Makes `metres` of the subject fill a band of the screen, whatever its size. */
    const fit = (metres: number, band: { middle: number; height: number }) => {
      const distance = Math.hypot(...frame.eye.map((value, axis) => value - frame.look[axis]!))
      fov = MathUtils.radToDeg(2 * Math.atan(metres / band.height / 2 / distance))
      lift = 0.5 - band.middle
    }
    if (portrait && frame.metres) {
      const band = name === 'hero' ? view.band : view.gap
      const across = ((frame.across ?? 0) * band.height * size.height) / size.width
      fit(Math.max(frame.metres, across), band)
    }
    // The two pictures of the whole line keep their width on squarer screens, so the door stays in.
    const squarer = (1.6 * size.height) / size.width
    if (!portrait && (name === 'hero' || name === 'method') && squarer > 1)
      fov = MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(fov / 2)) * squarer))
    // A low, wide band has room to spare: he steps aside for the words in its corner.
    // Under the heading of a short phone there is less room, so the camera takes in more.
    if (portrait && name === 'method' && view.room < 0.46)
      fov = MathUtils.radToDeg(
        2 * Math.atan((Math.tan(MathUtils.degToRad(fov / 2)) * 0.46) / view.room),
      )

    const low = portrait && name === 'hero' && lens.aspect > view.band.height * 2
    const aside = low ? 0.1 : frame.shift[0]
    if (name === 'review') fit(1.78, view.floor)
    if (name === 'door') fit(3, view.floor)
    if (name === 'method') lift = 0.5 - view.floor.middle
    // The plate above is as wide as the page: he comes up with the page, below it.
    if (name === 'experience' && !portrait) lift = -view.cover
    const drift = still ? 0 : (view.progress - 0.3) * 0.5
    lens.position.set(frame.eye[0] + drift, frame.eye[1], frame.eye[2])
    lens.lookAt(...frame.look)
    lens.fov = fov
    lens.aspect = size.width / size.height
    lens.setViewOffset(
      size.width,
      size.height,
      -aside * size.width,
      lift * size.height,
      size.width,
      size.height,
    )

    // The figure.
    const { figure, torso, head, armL, armR, foreL, foreR } = parts
    const { at, turn } = { ...POSES[shot.pose], ...frame }
    figure.position.set(...at)
    figure.rotation.y = turn
    // That camera stands where his elbow is.
    figure.visible = name !== 'door'
    const reading = shot.pose === 'counter' && read > 0
    m.attend = cut || still ? Number(reading) : damp(m.attend, Number(reading), 9, dt)
    const breath = still ? 0 : Math.sin(m.time * 1.7)

    // Measured from the plain pose, so where he looks never depends on the picture before.
    torso.rotation.set(0, 0, 0)
    head.updateWorldMatrix(true, false)
    const spot = new Vector3().setFromMatrixPosition(head.matrixWorld)
    const facing = Math.atan2(lens.position.x - spot.x, lens.position.z - spot.z) - turn
    const toCamera = MathUtils.euclideanModulo(facing + Math.PI, Math.PI * 2) - Math.PI
    lens.updateProjectionMatrix()
    lens.updateMatrixWorld()
    const seen = spot.clone().project(lens)
    const wide = Math.min(lens.aspect, 1.8)
    const aimX = view.pointed && !still ? (view.pointerX - seen.x) * wide * 0.55 : 0
    const aimY = view.pointed && !still ? (view.pointerY - seen.y) * 0.4 : 0
    // At the desk the work comes first: a glance over the shoulder, not a stare.
    const reach = shot.pose === 'desk' ? 0.55 : 1
    const yaw = MathUtils.clamp(toCamera * reach + aimX, -1.15, 1.15) * (1 - m.attend)
    // From a high camera the face would be all hair, so he looks up to it.
    const away = Math.hypot(lens.position.x - spot.x, lens.position.z - spot.z)
    const rise = Math.atan2(lens.position.y - spot.y, away)
    const pitch = MathUtils.clamp(-aimY - rise * 0.8, -0.45, 0.2)
    m.yaw = cut || still ? yaw : damp(m.yaw, yaw, 7, dt)
    m.pitch = cut || still ? pitch : damp(m.pitch, pitch, 7, dt)
    m.look = cut || still ? headAt(read) : damp(m.look, headAt(read), 16, dt)
    // One nod for the visitor who gets as far as Contact.
    const hello = name === 'contact' && !still && m.since > 0.7 && m.since < 1 ? 0.4 : 0
    m.hello = damp(m.hello, hello, 18, dt)
    // Turned first, then nodding: down is down from where he faces.
    head.rotation.order = 'YXZ'
    head.rotation.set(
      MathUtils.lerp(m.pitch, m.look, m.attend) + m.hello,
      // At the desk from the side the glasses would be one dark bar, so the head turns further than he does.
      m.yaw * 0.72 + m.attend * (name === 'hero' ? -0.1 : 0.62) + (shot.pose === 'desk' ? 0.5 : 0),
      0,
    )
    torso.rotation.set(m.attend * 0.06 + breath * 0.006, m.yaw * 0.28, 0)

    if (shot.pose === 'desk') {
      const tap = still ? 0 : 1
      armL.rotation.set(-0.2, 0, 0.05)
      armR.rotation.set(-0.2, 0, -0.05)
      foreL.rotation.set(-0.62 + tap * Math.max(0, Math.sin(m.time * 11)) * 0.07, 0, 0)
      foreR.rotation.set(-0.62 + tap * Math.max(0, Math.sin(m.time * 13 + 1)) * 0.07, 0, 0)
    } else if (shot.pose === 'greet') {
      armL.rotation.set(0.04, 0, 0.06)
      foreL.rotation.set(-0.15, 0, 0)
      armR.rotation.set(0.04, 0, -0.06)
      foreR.rotation.set(-0.15, 0, 0)
    } else {
      // One hand rests on the counter. The other goes up, and comes down on the crate.
      const up = reading && !still ? MathUtils.smoothstep(read, STAMP - 0.4, STAMP - 0.12) : 0
      const down = reading ? MathUtils.smoothstep(read, STAMP - 0.1, STAMP) : 0
      const lift = up - down
      armL.rotation.set(
        -0.14 - m.attend * (0.5 + lift * 0.9 + down * 0.66),
        0,
        0.07 + m.attend * (0.3 + lift * 0.5),
      )
      foreL.rotation.set(-0.5 - m.attend * (0.5 - down * 0.9), 0, 0)
      parts.stamp.visible = up > 0
      armR.rotation.set(-0.12 - m.attend * 0.12, 0, -0.07)
      foreR.rotation.set(-0.3 - m.attend * 0.45, 0, 0)
    }

    // The agents.
    world.units.forEach((unit, index) => {
      const part = parts.units[index]!
      const dx = unit.x - part.x
      const dz = unit.z - part.z
      const moved = Math.hypot(dx, dz)
      part.x = unit.x
      part.z = unit.z
      const { object, left, right } = part
      // The others wait close to those cameras.
      object.visible =
        name === 'hero' ? index === 1 : name === 'contact' ? index === 0 : name !== 'review'
      if (moved > 0.0005 && moved < 1) {
        const turn = Math.atan2(dx, dz)
        const gap =
          MathUtils.euclideanModulo(turn - object.rotation.y + Math.PI, Math.PI * 2) - Math.PI
        object.rotation.y += gap * Math.min(1, dt * 9)
        part.pace += moved * 11
      } else if (unit.job === null) {
        // Nothing to do: face the visitor.
        const turn = Math.atan2(lens.position.x - unit.x, lens.position.z - unit.z)
        const gap =
          MathUtils.euclideanModulo(turn - object.rotation.y + Math.PI, Math.PI * 2) - Math.PI
        object.rotation.y += gap * (still ? 1 : Math.min(1, dt * 4))
        part.pace = 0
      }
      left.rotation.x = Math.sin(part.pace) * 0.6
      right.rotation.x = -Math.sin(part.pace) * 0.6
      object.position.set(unit.x, Math.abs(Math.sin(part.pace)) * 0.035, unit.z)
    })

    // The crates.
    const place: Record<JobStage, number> = {
      waiting: 0,
      claimed: 0,
      carried: 0.62,
      review: COUNTER.y,
      shipped: COUNTER.y,
    }
    let gate = 0
    parts.crates.forEach(({ crate, open: blue, done }, index) => {
      const job = world.jobs[index]
      crate.visible = Boolean(job)
      if (!job) return
      let { x, z } = job
      let y = place[job.stage]
      const age = (m.ages.get(job.id) ?? 0) + dt
      m.ages.set(job.id, age)
      // A new job drops onto the floor.
      if (!still && job.stage === 'claimed') y = Math.max(0, 1.2 - age * age * 14)
      if (job.stage === 'review') {
        // From the agent's hands up onto the counter, in view of the wide camera.
        const up = still ? 1 : MathUtils.clamp(read / 0.35, 0, 1)
        x = MathUtils.lerp(HANDOVER.x, READING.x, up)
        y = MathUtils.lerp(place.carried, COUNTER.y, up) + Math.sin(up * Math.PI) * 0.3
        z = MathUtils.lerp(HANDOVER.z, READING.z, up)
      }
      if (job.stage === 'shipped') {
        const gone = (m.leaving.get(job.id) ?? 0) + dt
        m.leaving.set(job.id, gone)
        // He lets go first, and it is through the door as the count goes up.
        const along = Math.max(0, gone - 0.35) / (BELT_SECONDS - 0.35)
        x = READING.x + along * (gateAt.x - READING.x + 0.4)
        z = MathUtils.lerp(READING.z, COUNTER.z, Math.min(along * 5, 1))
        gate = along > 0.55 && along < 1 ? 1 : 0
        crate.visible = along < 1
      }
      // The close shot is about the one on the counter.
      if (name === 'review' && job.stage !== 'review' && job.stage !== 'shipped')
        crate.visible = false
      const carrier = world.units.findIndex((unit) => unit.job === job.id)
      const lift =
        job.stage === 'carried' && carrier >= 0 ? parts.units[carrier]!.object.position.y : 0
      crate.position.set(x, y + lift, z)
      crate.rotation.y =
        job.stage === 'carried' && carrier >= 0 ? parts.units[carrier]!.object.rotation.y : 0
      const stamped = job.stage === 'shipped' || (job.stage === 'review' && read >= STAMP)
      blue.visible = !stamped
      done.visible = stamped
      crate.children[2]!.visible = job.stage === 'waiting' || job.stage === 'claimed'
    })
    const shut = gate ? 0.35 : 1
    parts.shutter.scale.y = still ? shut : damp(parts.shutter.scale.y, shut, 7, dt)

    gl.render(scene, camera)
    if (!m.ready) {
      m.ready = true
      onReady()
    }
  }, 1)

  return <primitive object={parts.root} />
}

/** About 360 rows fill the window. Small phones, upright or not, get single pixels, or the signs cannot be read. */
function pixelSize() {
  const small = window.innerWidth < 380 || window.innerHeight < 440
  return Math.max(small ? 1 : 2, Math.round(window.innerHeight / 360))
}

export default function Stage({ onReady, onLost }: { onReady: () => void; onLost: () => void }) {
  const [pixel, setPixel] = useState(pixelSize)
  const [still, setStill] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    const onQuery = () => setStill(query.matches)
    const onResize = () => setPixel(pixelSize())
    query.addEventListener('change', onQuery)
    window.addEventListener('resize', onResize)
    return () => {
      query.removeEventListener('change', onQuery)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return (
    <Canvas
      dpr={1 / pixel}
      frameloop="demand"
      flat
      gl={{ antialias: false, alpha: true, powerPreference: 'low-power' }}
      camera={{ near: 0.1, far: 40 }}
      onCreated={({ gl }) => {
        gl.setClearAlpha(0)
        gl.domElement.addEventListener('webglcontextlost', onLost)
      }}
    >
      {/* Without its own boundary the canvas is hidden, at zero size, while the models load. */}
      <Suspense fallback={null}>
        <Floor still={still} onReady={onReady} />
      </Suspense>
    </Canvas>
  )
}
