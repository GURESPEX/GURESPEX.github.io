import { Canvas, useFrame, useLoader, useThree } from '@react-three/fiber'
import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import {
  CircleGeometry,
  Group,
  MathUtils,
  Mesh,
  NearestFilter,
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
import { floor, useFloor } from '../world/store'
import type { Stage as JobStage } from '../world/jobs'
import { createDissolve } from './dissolve'
import { createMaterial, createShadow, resolution } from './material'
import { POSES, SHOTS } from './shots'
import type { Shot } from './shots'
import { readLayout, readScroll, view } from './view'

const FRAME = 1 / 30
const COUNTER = { x: 0, y: 0.925, z: 0.62 }
/** Jobs are read beside the figure, not in front of it. */
const READING_X = 0.46
const GATE_X = 4.9
const BELT_SECONDS = 3.4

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
    texture.minFilter = NearestFilter
    texture.generateMipmaps = false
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
    put(take('counter'), COUNTER.x, 0, COUNTER.z)
    put(take('belt'), 2.6, 0, COUNTER.z)
    put(take('belt'), 6.6, 0, COUNTER.z)
    put(take('desk'), -4.4, 0, 1, Math.PI / 2)
    const gateTurn = -Math.PI / 2 + 0.42
    put(take('gate'), GATE_X, 0, COUNTER.z, gateTurn)
    const shutter = put(take('shutter'), GATE_X, 2.3, COUNTER.z, gateTurn)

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
      shutter,
      figure,
      units,
      crates,
      torso: figure.getObjectByName('torso')!,
      head: figure.getObjectByName('head')!,
      armL: figure.getObjectByName('armL')!,
      armR: figure.getObjectByName('armR')!,
      foreL: figure.getObjectByName('foreL')!,
      foreR: figure.getObjectByName('foreR')!,
    }
  }, [models, page, tile])

  const memory = useRef({
    shot: '',
    time: 0,
    idle: 0,
    after: 9,
    attend: 0,
    yaw: 0,
    pitch: 0,
    ready: false,
    leaving: new Map<number, number>(),
    dissolve: null as ReturnType<typeof createDissolve> | null,
  })

  useEffect(() => {
    const dissolve = createDissolve(gl.domElement)
    memory.current.dissolve = dissolve
    return () => dissolve.remove()
  }, [gl])

  // Thirty pictures a second, as the console aimed for. Without motion, only when something changed.
  useEffect(() => {
    let handle = 0
    let last = 0
    const loop = (now: number) => {
      handle = requestAnimationFrame(loop)
      if (now - last < FRAME * 1000 - 4) return
      last = now
      if (paused) return
      if (!still || floor.world.jobs.some((job) => job.stage !== 'shipped')) invalidate()
    }
    handle = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(handle)
  }, [still, paused, invalidate])

  useEffect(() => {
    const onScroll = () => {
      const before = view.shot
      readScroll()
      if ((still || paused) && view.shot !== before) invalidate()
    }
    const onPointer = (event: PointerEvent) => {
      view.pointerX = (event.clientX / window.innerWidth) * 2 - 1
      view.pointerY = 1 - (event.clientY / window.innerHeight) * 2
      view.pointed = true
    }
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element
      if (target.closest('[data-solid], a, button') || window.getSelection()?.toString()) return
      const pointer = new Vector2(
        (event.clientX / window.innerWidth) * 2 - 1,
        1 - (event.clientY / window.innerHeight) * 2,
      )
      const ray = new Raycaster()
      ray.setFromCamera(pointer, camera)
      const hit = ray.ray.intersectPlane(new Plane(new Vector3(0, 1, 0), 0), new Vector3())
      if (hit) floor.drop(hit.x, hit.z)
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
    // A tab that slept must not wake up a minute ahead.
    const dt = Math.min(delta, 0.1)
    m.time += dt
    resolution.set(gl.domElement.width, gl.domElement.height)

    // With motion off the agents still do the job, in one jump instead of a walk.
    floor.tick(still ? 0.8 : dt)
    const { world } = floor
    const open = world.jobs.some((job) => job.stage !== 'shipped')
    // A visitor who only watches gets a job to watch. After their own first job, no others come.
    m.idle = open || view.shot !== 'method' ? 0 : m.idle + dt
    if (!still && !floor.visited && m.idle > 6) {
      m.idle = 0
      floor.drop(MathUtils.randFloat(-2.6, 2.6), MathUtils.randFloat(2.2, 4.2), false)
    }

    // The camera moves in while a job is read, and stays to see it leave.
    const review = floor.review
    m.after = review > 0 ? 0 : m.after + dt
    const name = view.shot === 'method' && !still && m.after < 1.1 ? 'review' : view.shot
    const cut = m.shot !== name
    if (cut) {
      if (m.shot && !still && !paused) {
        gl.render(scene, camera)
        m.dissolve?.start(gl.domElement)
      }
      m.shot = name
    }
    const shot: Shot = SHOTS[name]
    parts.aside.visible = name !== 'hero'

    // Camera: fixed, with a slow drift that follows the scroll.
    const lens = camera as PerspectiveCamera
    const portrait = size.width / size.height < 0.9
    const frame = portrait ? shot.tall : shot.wide
    let { fov } = frame
    let lift = frame.shift[1]
    /** Makes `metres` of the subject fill a band of the screen, whatever its size. */
    const fit = (metres: number, band: { middle: number; height: number }) => {
      const distance = Math.hypot(...frame.eye.map((value, axis) => value - frame.look[axis]!))
      fov = MathUtils.radToDeg(2 * Math.atan(metres / band.height / 2 / distance))
      lift = 0.5 - band.middle
    }
    if (portrait && name === 'hero') fit(0.8, view.band)
    if (name === 'review') fit(1.75, view.floor)
    if (name === 'method') lift = 0.5 - view.floor.middle
    const drift = still ? 0 : (view.progress - 0.3) * 0.5
    lens.position.set(frame.eye[0] + drift, frame.eye[1], frame.eye[2])
    lens.lookAt(...frame.look)
    lens.fov = fov
    lens.aspect = size.width / size.height
    lens.setViewOffset(
      size.width,
      size.height,
      -frame.shift[0] * size.width,
      lift * size.height,
      size.width,
      size.height,
    )

    // The figure.
    const { figure, torso, head, armL, armR, foreL, foreR } = parts
    const pose = POSES[shot.pose]
    figure.position.set(...pose.at)
    figure.rotation.y = pose.turn
    const reading = shot.pose === 'counter' && review > 0
    m.attend = cut || still ? Number(reading) : damp(m.attend, Number(reading), 9, dt)
    const breath = still ? 0 : Math.sin(m.time * 1.7)

    head.updateWorldMatrix(true, false)
    const spot = new Vector3().setFromMatrixPosition(head.matrixWorld)
    const facing = Math.atan2(lens.position.x - spot.x, lens.position.z - spot.z) - pose.turn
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
    // Two nods: the head comes up from the job and goes down again, twice, and then it ships.
    const nodding = MathUtils.clamp((review - 0.5) / 0.44, 0, 1)
    const nod = -0.5 * (0.5 - 0.5 * Math.cos(nodding * Math.PI * 4))
    head.rotation.set(
      MathUtils.lerp(m.pitch, 0.5, m.attend) + nod * m.attend,
      m.yaw * 0.72 + m.attend * 0.42,
      0,
    )
    torso.rotation.set(m.attend * 0.06 + breath * 0.006, m.yaw * 0.28, 0)

    if (shot.pose === 'desk') {
      const tap = still ? 0 : 1
      armL.rotation.set(-0.2, 0, 0.05)
      armR.rotation.set(-0.2, 0, -0.05)
      foreL.rotation.set(-0.85 + tap * Math.max(0, Math.sin(m.time * 11)) * 0.07, 0, 0)
      foreR.rotation.set(-0.85 + tap * Math.max(0, Math.sin(m.time * 13 + 1)) * 0.07, 0, 0)
    } else if (shot.pose === 'greet') {
      armL.rotation.set(0.04, 0, 0.06)
      foreL.rotation.set(-0.15, 0, 0)
      armR.rotation.set(-0.5, 0, -0.55)
      foreR.rotation.set(-2.1, 0, still ? 0.1 : 0.1 + Math.sin(m.time * 4) * 0.16)
    } else {
      // Both hands on the counter while reading, one beside the crate.
      armL.rotation.set(-0.14 - m.attend * 0.42, 0, 0.07 + m.attend * 0.22)
      foreL.rotation.set(-0.5 - m.attend * 0.45, 0, 0)
      armR.rotation.set(-0.12 - m.attend * 0.3, 0, -0.07)
      foreR.rotation.set(-0.3 - m.attend * 0.6, 0, 0)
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
      if (job.stage === 'review' || job.stage === 'shipped') {
        x = READING_X
        z = COUNTER.z
      }
      if (job.stage === 'shipped') {
        const gone = (m.leaving.get(job.id) ?? 0) + (still ? BELT_SECONDS : dt)
        m.leaving.set(job.id, gone)
        const along = Math.max(0, gone - 0.35) / BELT_SECONDS
        x = READING_X + along * (GATE_X - READING_X + 0.4)
        gate = along > 0.55 && along < 1 ? 1 : 0
        crate.visible = along < 1
      }
      const carrier = world.units.findIndex((unit) => unit.job === job.id)
      const lift =
        job.stage === 'carried' && carrier >= 0 ? parts.units[carrier]!.object.position.y : 0
      crate.position.set(x, place[job.stage] + lift, z)
      crate.rotation.y =
        job.stage === 'carried' && carrier >= 0 ? parts.units[carrier]!.object.rotation.y : 0
      blue.visible = job.stage !== 'shipped'
      done.visible = job.stage === 'shipped'
      crate.children[2]!.visible = job.stage === 'waiting' || job.stage === 'claimed'
    })
    parts.shutter.scale.y = still ? 1 : damp(parts.shutter.scale.y, gate ? 0.35 : 1, 7, dt)

    gl.render(scene, camera)
    if (!m.ready) {
      m.ready = true
      onReady()
    }
  }, 1)

  return <primitive object={parts.root} />
}

/** Big enough that about 300 rows fill the window, and never a fraction of a CSS pixel. */
function pixelSize() {
  return Math.max(2, Math.round(window.innerHeight / 300))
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
