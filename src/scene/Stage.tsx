import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, use, useEffect, useMemo, useRef, useState } from 'react'
import {
  Color,
  Group,
  LinearFilter,
  MathUtils,
  Mesh,
  NearestFilter,
  NearestMipmapLinearFilter,
  NoColorSpace,
  PerspectiveCamera,
  PlaneGeometry,
  Raycaster,
  RepeatWrapping,
  TextureLoader,
  Vector2,
  Vector3,
  Vector4,
} from 'three'
import type { BufferGeometry, Material, Object3D, ShaderMaterial } from 'three'
import { BAND, guide } from '../world/guide'
import hall from '../world/hall.json'
import { DESK, feeling, PADS, RAIL, SECONDS, SIZE } from '../world/line'
import { line } from '../world/store'
import { laneAt, POINTS, STOPS } from '../world/tour'
import type { StopId } from '../world/tour'
import { glide, walkTo } from '../world/walk'
import { loadPack } from './load'
import {
  actorMaterial,
  LAMPS,
  noLight,
  resolution,
  roomMaterial,
  shadowMaterial,
  skyMaterial,
} from './material'
import type { Light } from './material'
import { Person } from './person'
import type { Gesture } from './person'
import { rectOf, Robot } from './robot'

const WORLD = '/world/'
const TILES = ['floor', 'brick', 'plaster', 'panel', 'tile', 'metal', 'concrete']

async function picture(name: string, repeat = false) {
  const map = await new TextureLoader().loadAsync(`${WORLD}${name}.png`)
  map.colorSpace = NoColorSpace
  // The pack counts from the top, the way the pictures are stored. Only the sky is a plain plane.
  map.flipY = name === 'sky'
  map.magFilter = NearestFilter
  map.minFilter = NearestMipmapLinearFilter
  map.anisotropy = 1
  if (repeat) map.wrapS = map.wrapT = RepeatWrapping
  return map
}

async function load() {
  const [room, robot, person, atlas, skin, sky, ...tiles] = await Promise.all([
    loadPack(`${WORLD}room.pack`),
    loadPack(`${WORLD}robot.pack`),
    loadPack(`${WORLD}person.pack`),
    picture('atlas'),
    picture('person'),
    picture('sky'),
    ...TILES.map((name) => picture(`tile-${name}`, true)),
  ])
  sky.minFilter = LinearFilter
  return { room, robot, person, atlas, skin, sky, tiles }
}

let loading: ReturnType<typeof load> | undefined
const models = () => (loading ??= load())

type Assets = Awaited<ReturnType<typeof load>>

/** How each stop is framed: the metres that must fit, and the height the camera looks at. */
const FRAMES: Record<StopId, { w: number; h: number; y: number }> = {
  hero: { w: 3.3, h: 2.9, y: 1.22 },
  'job-0': { w: 3.7, h: 3.3, y: 1.06 },
  'job-1': { w: 3.7, h: 3.3, y: 1.06 },
  'job-2': { w: 3.7, h: 3.3, y: 1.06 },
  'job-3': { w: 3.7, h: 3.3, y: 1.06 },
  method: { w: 4.4, h: 3.15, y: 1.06 },
  projects: { w: 4.3, h: 3.3, y: 1.1 },
  skills: { w: 3.5, h: 3.4, y: 1.14 },
  education: { w: 3.4, h: 3.3, y: 1.06 },
  contact: { w: 3.8, h: 3.4, y: 1.14 },
}
const LENS = 30
/** The depth at which those metres are measured: between him and the things on the wall. */
const PLANE = -0.7
/** The little robot keeps to its own lane, between his and the line's. */
const PET = { z: 0.42, gap: 0.9 }
const LINE_Z = hall.line.z
const COLORS = ['#f0a63c', '#5b78ff', '#3fb585', '#ea6a58', '#a47be0']
const BACK = -2.6

const near = <T extends { x: number }>(list: Array<T>, x: number, count: number) =>
  [...list].sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x)).slice(0, count)

function build({ room, robot, person, atlas, skin, sky, tiles }: Assets) {
  const root = new Group()
  const picks = new Map<string, Mesh<BufferGeometry, ShaderMaterial>>()
  const shared = roomMaterial(atlas)
  for (const [name, shape] of room.shapes) {
    const tile = name.startsWith('tile:') ? TILES.indexOf(name.slice(5)) : -1
    const thing = /-\d+$/.test(name)
    const mesh = new Mesh(
      shape,
      tile >= 0 ? roomMaterial(tiles[tile]!, 0.12) : thing ? roomMaterial(atlas) : shared,
    )
    mesh.name = name
    if (thing) {
      shape.computeBoundingBox()
      picks.set(name, mesh as never)
    }
    root.add(mesh)
  }

  const evening = new Mesh(new PlaneGeometry(64, 16), skyMaterial(sky))
  evening.position.set(0, 6.1, -24)
  root.add(evening)

  const kit = { pack: robot.pack, shapes: robot.shapes, map: atlas }
  const himLight = noLight()
  const him = new Person(person.shapes.get('person')!, person.pack.bones!, skin, himLight)
  him.mesh.position.set(POINTS.hero[0]!.him, 0, hall.lane)
  root.add(him.mesh)

  const crew = COLORS.map((color, k) => new Robot(kit, color, k))
  const pet = new Robot(kit, '#e9e2cf', 1)
  root.add(...crew.map((one) => one.root), pet.root)

  const crateLight = noLight()
  const boxes = Array.from({ length: 8 }, () => {
    const body = new Mesh(robot.shapes.get('crate')!, actorMaterial(atlas, crateLight))
    const label = new Mesh(
      robot.shapes.get('label')!,
      actorMaterial(atlas, crateLight, { rect: rectOf(kit, 'labelOpen'), glow: 0.5 }),
    )
    body.add(label)
    body.visible = false
    root.add(body)
    return { body, label, id: 0, x: 0, y: 0, z: 0, fall: 0, gone: 0 }
  })

  const tv = new Mesh(
    robot.shapes.get('tv')!,
    actorMaterial(atlas, himLight, { rect: rectOf(kit, 'tv0'), glow: 1 }),
  )
  tv.position.set(hall.stops.projects - 0.85, 0.595, BACK + 0.42 + 0.262)
  root.add(tv)

  const dark = shadowMaterial()
  const disc = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const shadows = Array.from({ length: 7 }, () => {
    const shade = new Mesh(disc, dark)
    shade.scale.set(0.62, 1, 0.46)
    root.add(shade)
    return shade
  })

  const lamps = room.pack.lamps!.map(([x, y, z, power, r, g, b]) => ({
    x,
    y,
    z,
    power,
    color: new Color(r, g, b),
  }))
  const light = (to: Light, x: number) =>
    near(lamps, x, LAMPS).forEach((lamp, i) => {
      to.at[i]!.set(lamp.x, lamp.y, lamp.z, lamp.power * 0.085)
      to.color[i]!.copy(lamp.color)
    })

  const free = () => {
    root.traverse((object: Object3D) => {
      const mesh = object as Mesh
      if (!mesh.isMesh) return
      ;(mesh.material as Material).dispose()
    })
  }
  return {
    root,
    picks,
    evening,
    him,
    himLight,
    crew,
    pet,
    boxes,
    crateLight,
    tv,
    kit,
    shadows,
    light,
    free,
  }
}

type Scene = ReturnType<typeof build>

/** Here the words stand on the right. */
const RIGHT = new Set<StopId>(['skills', 'contact'])

/** Which part of the picture the words leave free, in shares of it. */
function openPart(stop: StopId, band: boolean, width: number, height: number) {
  if (band) return { x0: 0, x1: 1, y0: 0, y1: 1 }
  const route = 72 / height
  // A phone on its side has no height for words under the line, so they stand beside it.
  if (stop === 'method' && height > 480) {
    const plate =
      document.querySelector('.method-plate')?.getBoundingClientRect().height ?? height * 0.44
    return { x0: 0, x1: 1, y0: 0, y1: Math.max(0.36, 1 - route - plate / height - 24 / height) }
  }
  // The same sizes stand in site.css as --side and --words.
  const words = (Math.min(width * 0.05, 88) + Math.min(width * 0.44, 620)) / width
  if (RIGHT.has(stop)) return { x0: 0, x1: 1 - words, y0: 0, y1: 1 - route }
  return { x0: words, x1: 1, y0: 0, y1: 1 - route }
}

function Hall({ assets, still, onReady }: { assets: Assets; still: boolean; onReady: () => void }) {
  const parts = useMemo(() => build(assets), [assets])
  const { gl, size, scene } = useThree()
  const camera = useThree((state) => state.camera) as PerspectiveCamera
  const pointer = useRef({ x: 0, y: 0, in: false, fresh: false })
  const memory = useRef({
    walker: { x: POINTS.hero[0]!.him, speed: 0, facing: 0 },
    pet: { x: POINTS.hero[0]!.him + 1.3, speed: 0, turn: 0, side: 1 },
    turn: 0.25,
    lean: 0,
    lift: 0,
    time: 0,
    signed: 0,
    shipped: 0,
    old: [] as Array<number>,
    ready: false,
    warm: false,
  })
  const tags = useRef<Array<HTMLElement>>([])
  const spot = useRef<HTMLElement>(null)
  const proof = useRef<HTMLElement>(null)

  useEffect(() => () => parts.free(), [parts])

  // Pointing at the hall. The words keep their own clicks.
  useEffect(() => {
    const caster = new Raycaster()
    const at = new Vector2()
    const find = (event: PointerEvent | MouseEvent) => {
      if ((event.target as Element).closest?.('[data-solid]')) return null
      const box = gl.domElement.getBoundingClientRect()
      if (event.clientY > box.bottom || event.clientY < box.top) return null
      at.set(
        ((event.clientX - box.left) / box.width) * 2 - 1,
        1 - ((event.clientY - box.top) / box.height) * 2,
      )
      caster.setFromCamera(at, camera)
      const robots = [...parts.crew, parts.pet]
      const things = [...parts.picks.values(), ...robots.map((one) => one.root)]
      const hit = caster.intersectObjects(things, true)[0]
      if (!hit) return null
      const robot = robots.find((one) => {
        let object: Object3D | null = hit.object
        while (object && object !== one.root) object = object.parent
        return object !== null
      })
      return robot ?? hit.object.name
    }
    const move = (event: PointerEvent) => {
      pointer.current.x = (event.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = 1 - (event.clientY / window.innerHeight) * 2
      pointer.current.in = event.pointerType === 'mouse'
      if (event.pointerType !== 'mouse') return
      const hit = find(event)
      const key = typeof hit === 'string' ? hit : ''
      if (key || guide.hover.startsWith('hall:')) guide.point(key && `hall:${key}`)
      document.body.style.cursor = hit ? 'pointer' : ''
    }
    const press = (event: MouseEvent) => {
      const hit = find(event)
      if (!hit) return
      if (hit instanceof Robot) return hit.poke()
      const dash = hit.lastIndexOf('-')
      guide.go(hit.slice(0, dash) as StopId, Number(hit.slice(dash + 1)))
    }
    const leave = () => (pointer.current.in = false)
    window.addEventListener('pointermove', move)
    window.addEventListener('click', press)
    document.addEventListener('pointerleave', leave)
    return () => {
      window.removeEventListener('pointermove', move)
      window.removeEventListener('click', press)
      document.removeEventListener('pointerleave', leave)
      document.body.style.cursor = ''
    }
  }, [camera, gl, parts])

  useFrame((_, passed) => {
    const m = memory.current
    const calm = still || line.paused
    const dt = Math.min(passed, 0.1)
    if (!calm) m.time += dt
    const { place } = guide
    const band = matchMedia(BAND).matches
    gl.getDrawingBufferSize(resolution.value)

    // ---- the camera: both stops' framings, mixed by how far the way between them has come
    const here = STOPS[place.before]!
    const next = STOPS[Math.min(place.before + 1, STOPS.length - 1)]!
    const t = still ? Math.round(place.between) : MathUtils.smoothstep(place.between, 0, 1)
    const a = openPart(here, band, size.width, size.height)
    const b = openPart(next, band, size.width, size.height)
    const open = {
      x0: MathUtils.lerp(a.x0, b.x0, t),
      x1: MathUtils.lerp(a.x1, b.x1, t),
      y0: MathUtils.lerp(a.y0, b.y0, t),
      y1: MathUtils.lerp(a.y1, b.y1, t),
    }
    const wide = (open.x1 - open.x0) * size.width
    const high = (open.y1 - open.y0) * size.height
    const aspect = wide / high
    const frame = (stop: StopId) => Math.max(FRAMES[stop].h, FRAMES[stop].w / aspect)
    const metres = MathUtils.lerp(frame(here), frame(next), t)
    const aim = MathUtils.lerp(FRAMES[here].y, FRAMES[next].y, t)
    const near = POINTS[STOPS[place.stop]!][place.point]!
    // Halfway between the thing and the place he stands for it, so both are in the picture.
    const focus = still ? (near.x + near.him) / 2 : (place.x + place.him) / 2
    const away = metres / (2 * Math.tan(MathUtils.degToRad(LENS / 2)))
    const quick = calm ? 1 : 1 - Math.exp(-dt * 4)
    const look = pointer.current
    m.lean += ((look.in && !calm ? look.x : 0) * 0.22 - m.lean) * quick
    m.lift += ((look.in && !calm ? look.y : 0) * 0.1 - m.lift) * quick
    camera.fov = LENS
    camera.near = 0.5
    camera.far = 60
    camera.position.set(focus + m.lean, aim + 0.34 + m.lift, PLANE + away)
    camera.lookAt(focus + m.lean * 0.25, aim, PLANE)
    camera.aspect = aspect
    camera.setViewOffset(
      wide,
      high,
      -open.x0 * size.width,
      -open.y0 * size.height,
      size.width,
      size.height,
    )
    camera.updateMatrixWorld()
    parts.evening.position.x = camera.position.x * 0.9 + 7

    // ---- him
    const goal = still ? POINTS[STOPS[place.stop]!][place.point]!.him : place.him
    const side = (metres * (size.width / high)) / 2
    const before = m.walker.x
    m.walker = still
      ? { x: goal, speed: 0, facing: 0 }
      : walkTo(
          m.walker,
          goal,
          dt,
          Math.max(2.6, metres * aspect * 0.5 + 0.9 + Math.abs(focus - goal)),
        )
    const jumped = Math.abs(m.walker.x - before) > 1
    const lane = laneAt(m.walker.x)
    const slope = (laneAt(m.walker.x + 0.05) - laneAt(m.walker.x - 0.05)) / 0.1
    const moved = jumped ? 0 : Math.hypot(m.walker.x - before, lane - laneAt(before))
    const thing = POINTS[STOPS[place.stop]!][place.point]!
    const toThing = Math.sign(thing.x - m.walker.x) || 1
    const stop = STOPS[place.stop]!
    const walking = Math.abs(m.walker.speed) > 0.12
    const turn = walking
      ? m.walker.facing * 1.36 - Math.atan(slope)
      : stop === 'hero' || stop === 'contact'
        ? 0.12
        : toThing * 0.42
    const gap = MathUtils.euclideanModulo(turn - m.turn + Math.PI, Math.PI * 2) - Math.PI
    m.turn += calm ? gap : gap * (1 - Math.exp(-dt * 7))
    const desk = stop === 'method' && place.point === DESK
    if (line.world.shipped !== m.shipped) {
      m.shipped = line.world.shipped
      m.signed = desk ? 2 : 0
    }
    m.signed = Math.max(0, m.signed - dt)
    const gesture: Gesture =
      m.signed > 1.65
        ? 'stamp'
        : walking
          ? 'rest'
          : stop === 'contact'
            ? 'wave'
            : stop === 'hero'
              ? 'rest'
              : desk
                ? 'think'
                : 'show'
    // He looks where the visitor points. Otherwise at the thing, and at the visitor now and then.
    const glance = m.time % 7 < 2.6 || stop === 'hero' || stop === 'contact'
    const eyes = new Vector3(m.walker.x, 1.6, lane).project(camera)
    const follow =
      look.in && !calm && !walking
        ? (look.x - eyes.x) * 0.9
        : glance || calm
          ? 0.05
          : toThing * 0.85
    parts.light(parts.himLight, m.walker.x)
    parts.him.mesh.position.set(m.walker.x, 0, lane)
    parts.him.mesh.rotation.y = m.turn
    parts.him.update(
      {
        moved,
        speed: Math.abs(m.walker.speed) * Math.hypot(1, slope),
        turn: m.turn,
        look: walking ? -m.turn * 0.34 : follow - m.turn * 0.7,
        nod: desk ? 0.35 : look.in && !calm && !walking ? (eyes.y - look.y) * 0.18 : 0,
        gesture,
        side: toThing as 1 | -1,
      },
      calm ? 0 : dt,
      still,
    )
    parts.shadows[0]!.position.set(m.walker.x, 0.02, lane)

    // ---- the little robot that comes along
    if (walking) m.pet.side = -m.walker.facing
    // By the line it stays at the door, out of the way of the five at work.
    const behind =
      stop === 'method'
        ? PADS[0]! - 1.25
        : goal + (walking ? m.pet.side * PET.gap : stop === 'hero' ? 1.1 : -toThing * PET.gap)
    const pet = still
      ? { x: behind, speed: 0 }
      : Math.abs(behind - m.pet.x) > side + 3
        ? { x: behind - Math.sign(behind - m.pet.x) * (side + 1.5), speed: 0 }
        : glide(m.pet.x, m.pet.speed, behind, dt, 3.4, 6)
    // Where he changes lanes he crosses the robot's, and it makes way for him.
    const room = Math.sqrt(Math.max(0, 0.65 ** 2 - (lane - PET.z) ** 2))
    if (Math.abs(pet.x - m.walker.x) < room) {
      pet.x = m.walker.x + (Math.sign(m.pet.x - m.walker.x) || 1) * room
      pet.speed = 0
    }
    const rolled = Math.abs(pet.x - m.pet.x) > 1 ? 0 : pet.x - m.pet.x
    const fast = Math.abs(pet.speed) > 0.1
    m.pet.x = pet.x
    m.pet.speed = pet.speed
    m.pet.turn = fast
      ? Math.sign(pet.speed) * (Math.PI / 2)
      : MathUtils.clamp((m.walker.x - pet.x) * 0.5, -0.6, 0.6)
    parts.light(parts.pet.light, pet.x)
    parts.pet.update(
      {
        x: pet.x,
        z: PET.z,
        moved: rolled,
        turn: m.pet.turn,
        feeling: fast
          ? 'focus'
          : stop === 'contact' || stop === 'education'
            ? 'happy'
            : stop === 'skills'
              ? 'think'
              : 'open',
        holding: 0,
        look:
          look.in && !calm
            ? look.x * 0.6 - m.pet.turn
            : MathUtils.clamp((m.walker.x - pet.x) * 0.3, -0.5, 0.5),
      },
      calm ? 0 : dt,
      still,
    )
    parts.shadows[1]!.position.set(pet.x, 0.02, PET.z)

    // ---- the line
    const close = here === 'method' || next === 'method'
    if (close) {
      if (!m.warm) {
        // The line has been at work before the visitor came.
        for (let i = 0; i < 30 * 26; i++) line.tick(1 / 30)
        m.warm = true
        if (still) line.finish()
      }
      if (!still) line.tick(dt)
      const { world } = line
      parts.light(parts.crateLight, focus)
      parts.crew.forEach((robot, k) => {
        const now = world.robots[k]!
        const old = m.old[k] ?? now.x
        m.old[k] = now.x
        const working = now.mode === 'work'
        const turnTo = working
          ? Math.PI * 0.9
          : ['idle', 'lift', 'back'].includes(now.mode)
            ? now.mode === 'idle'
              ? -0.5
              : -Math.PI / 2
            : Math.PI / 2
        parts.light(robot.light, now.x)
        robot.update(
          {
            x: now.x,
            z: LINE_Z,
            moved: now.x - old,
            turn: turnTo,
            feeling: feeling(world, k),
            holding: now.crate ? 1 : 0,
            look: now.mode === 'idle' ? 0.4 : 0,
          },
          calm ? 0 : dt,
          still,
        )
        parts.shadows[k + 2]!.position.set(now.x, 0.03, LINE_Z)
        const tag = tags.current[k]
        if (tag) {
          const at = new Vector3(now.x, 1.02, LINE_Z).project(camera)
          // On a small screen two robots that meet at a pad would have one label over the other.
          const beside = new Vector3(world.robots[place.point]?.x, 1.02, LINE_Z).project(camera)
          const over = Math.abs(at.x - beside.x) * size.width < 260
          const seen =
            stop === 'method' && Math.abs(at.x) < 1.1 && (k === place.point || !over || !band)
          tag.hidden = !seen
          if (seen)
            tag.style.transform = `translate(${((at.x + 1) / 2) * size.width}px, ${((1 - at.y) / 2) * size.height}px) translate(-50%, -100%)`
        }
      })
      placeBoxes(parts, calm ? 0 : dt, still)
    }
    if (proof.current) {
      const at = new Vector3(PADS[DESK]! + 0.3, 0.82, LINE_Z).project(camera)
      const seen = desk && (m.signed > 0 || line.world.pads[DESK] !== null)
      proof.current.hidden = !seen
      if (seen) {
        // Over the desk, to the right of him, and never past the edge of the screen.
        const left = Math.min(
          ((at.x + 1) / 2) * size.width,
          size.width - proof.current.offsetWidth - 8,
        )
        proof.current.style.transform = `translate(${left}px, ${((1 - at.y) / 2) * size.height}px) translateY(-100%)`
      }
    }
    for (const robot of parts.crew) robot.root.visible = close
    parts.shadows.forEach((shade, k) => (shade.visible = k < 2 || close))
    if (!close) for (const tag of tags.current) tag.hidden = true

    // ---- what the visitor points at, or what the lit line is about
    const key = guide.hover.replace('hall:', '') || `${stop}-${place.point}`
    let named = false
    const pulse = calm ? 1 : 0.5 + 0.5 * Math.sin(m.time * 3.4)
    for (const [name, mesh] of parts.picks) {
      const uniforms = mesh.material.uniforms
      const on = name === key || (key === 'education-1' && /^education-[2-4]$/.test(name)) ? 1 : 0
      uniforms.uPick!.value += (on - uniforms.uPick!.value) * (calm ? 1 : 1 - Math.exp(-dt * 8))
      uniforms.uPulse!.value = pulse
      if (on && spot.current) {
        const { min, max } = mesh.geometry.boundingBox!
        const at = new Vector3((min.x + max.x) / 2, max.y + 0.1, max.z).project(camera)
        named = spot.current.textContent !== '' && Math.abs(at.x) < 1
        if (named)
          spot.current.style.transform = `translate(${((at.x + 1) / 2) * size.width}px, ${((1 - at.y) / 2) * size.height}px) translate(-50%, -100%)`
      }
      if (name.startsWith('projects-')) mesh.position.z = uniforms.uPick!.value * 0.16
    }
    if (spot.current) spot.current.hidden = !named
    const game =
      Number((key.startsWith('projects-') ? key : '').slice(9)) ||
      (stop === 'projects' ? place.point : 0)
    ;((parts.tv.material as ShaderMaterial).uniforms.uRect!.value as Vector4).copy(
      rectOf(parts.kit, `tv${game}`),
    )

    gl.render(scene, camera)
    if (!m.ready && guide.live) {
      m.ready = true
      tags.current = [...document.querySelectorAll<HTMLElement>('.tag')]
      spot.current = document.querySelector('.spot')
      proof.current = document.querySelector('.proof')
      onReady()
    }
  }, 1)

  return <primitive object={parts.root} />
}

/** Crates with weight: they are carried, set down, drop the last bit and bounce once. */
function placeBoxes(parts: Scene, dt: number, still: boolean) {
  const { world } = line
  const quick = (rate: number) => (still ? 1 : 1 - Math.exp(-dt * rate))
  const claim = (id: number) => {
    let box = parts.boxes.find((one) => one.id === id)
    if (!box) {
      box = parts.boxes.find((one) => one.id === 0)
      if (!box) return null
      Object.assign(box, { id, x: PADS[0], y: still ? 0.35 : 1.7, z: LINE_Z, fall: 0, gone: 0 })
    }
    return box
  }
  const seen = new Set<number>()
  const dress = (box: (typeof parts.boxes)[number], label: string, turn = 0) => {
    box.body.visible = true
    box.body.position.set(box.x, box.y, box.z)
    box.body.rotation.y = turn
    ;((box.label.material as ShaderMaterial).uniforms.uRect!.value as Vector4).copy(
      rectOf(parts.kit, label),
    )
  }

  world.pads.forEach((crate, k) => {
    if (!crate) return
    const box = claim(crate.id)
    if (!box) return
    seen.add(crate.id)
    box.x += (PADS[k]! - box.x) * quick(12)
    box.z += (LINE_Z - box.z) * quick(7)
    const top = 0.35
    if (still) box.y = top
    for (let left = dt; left > 1e-5; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120)
      box.fall -= 9.8 * h
      box.y += box.fall * h
      if (box.y < top) {
        box.y = top
        box.fall = box.fall < -0.5 ? -box.fall * 0.28 : 0
      }
    }
    dress(box, crate.returned && k === 1 ? 'labelBack' : k === DESK ? 'labelDone' : 'labelOpen')
  })

  world.robots.forEach((robot, k) => {
    if (!robot.crate) return
    const box = claim(robot.crate.id)
    if (!box) return
    seen.add(robot.crate.id)
    const body = parts.crew[k]!
    const up =
      robot.mode === 'lift' && !still
        ? MathUtils.smoothstep(robot.since / SECONDS.lift, 0.15, 0.9)
        : 1
    const held = {
      x: robot.x + Math.sin(body.heading) * SIZE.hold,
      z: LINE_Z + Math.cos(body.heading) * SIZE.hold,
    }
    const from = PADS[k]!
    box.x = MathUtils.lerp(from, held.x, up)
    box.z = MathUtils.lerp(LINE_Z, held.z, up)
    box.y = MathUtils.lerp(0.35, 0.33 + body.root.position.y, up) + Math.sin(up * Math.PI) * 0.1
    box.fall = 0
    dress(
      box,
      robot.crate.returned && k === 1 ? 'labelBack' : 'labelOpen',
      up === 1 ? body.heading : 0,
    )
  })

  if (world.rail) {
    const box = claim(world.rail.crate.id)
    if (box) {
      seen.add(box.id)
      box.x = world.rail.x
      box.y += (1.93 - box.y) * quick(5)
      box.z += (LINE_Z - 1.05 - box.z) * quick(5)
      box.fall = 0
      dress(box, 'labelBack', still ? 0 : Math.sin((world.rail.x - RAIL.to) * 2) * 0.12)
    }
  }

  // Signed: into the lorry.
  for (const box of parts.boxes) {
    if (!box.id || seen.has(box.id)) continue
    box.gone += still ? 2 : dt
    const go = Math.min(box.gone / 0.9, 1)
    box.body.visible = go < 1
    if (go >= 1) {
      box.id = 0
      continue
    }
    const k = MathUtils.smoothstep(go, 0, 1)
    box.x = MathUtils.lerp(PADS[DESK]!, hall.line.truck + 0.1, k)
    box.z = MathUtils.lerp(LINE_Z, BACK + 0.5, k)
    box.y = MathUtils.lerp(0.35, 0.5, k) + Math.sin(k * Math.PI) * 0.75
    dress(box, 'labelDone', k * 1.2)
  }
}

/** Near 540 rows of picture whatever the screen, in whole screen pixels. */
function pixelSize() {
  const h = window.innerHeight
  return matchMedia(BAND).matches || h < 620 ? 1 : h < 1300 ? 2 : 3
}

function Loaded(props: { still: boolean; onReady: () => void }) {
  return <Hall assets={use(models())} {...props} />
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
      flat
      gl={{ antialias: false, powerPreference: 'low-power' }}
      onCreated={({ gl }) => {
        gl.setClearColor(new Color('#2a1c2c'))
        gl.domElement.addEventListener('webglcontextlost', onLost)
      }}
    >
      {/* Without its own boundary the canvas is hidden, at zero size, while the models load. */}
      <Suspense fallback={null}>
        <Loaded still={still} onReady={onReady} />
      </Suspense>
    </Canvas>
  )
}
