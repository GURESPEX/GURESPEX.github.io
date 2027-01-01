import { BufferAttribute, BufferGeometry } from 'three'

// The small format art/pack.py writes, gzipped: a length, a JSON list, then the arrays.

type Span = [at: number, size: number]
export type Packed = {
  name: string
  low: [number, number, number]
  span: [number, number, number]
  count: number
  pos: Span
  index: Span
  uv: Span
  color?: Span
  normal?: Span
  weights?: Span
  bones?: Span
  parent?: string | null
  pivot?: [number, number, number]
  group?: string
}
export type Bone = [name: string, parent: number, x: number, y: number, z: number]
export type Pack = {
  meshes: Array<Packed>
  lamps?: Array<
    [x: number, y: number, z: number, strength: number, r: number, g: number, b: number]
  >
  bones?: Array<Bone>
  rects?: Record<string, [x: number, y: number, w: number, h: number]>
  size?: number
}

export async function loadPack(url: string) {
  const answer = await fetch(url)
  if (!answer.ok) throw new Error(`${url}: ${answer.status}`)
  const plain = answer.body!.pipeThrough(new DecompressionStream('gzip'))
  const data = await new Response(plain).arrayBuffer()
  const head = new DataView(data).getUint32(0, true)
  const pack = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, head))) as Pack
  const start = 4 + head
  const shapes = new Map<string, BufferGeometry>()
  for (const mesh of pack.meshes) {
    const shape = new BufferGeometry()
    const steps = new Uint16Array(data, start + mesh.pos[0], mesh.pos[1])
    const places = new Float32Array(steps.length)
    for (let i = 0; i < steps.length; i++)
      places[i] = mesh.low[i % 3]! + (steps[i]! / 65535) * mesh.span[i % 3]!
    shape.setAttribute('position', new BufferAttribute(places, 3))
    const uv = new Int16Array(data, start + mesh.uv[0], mesh.uv[1])
    shape.setAttribute(
      'uv',
      new BufferAttribute(
        Float32Array.from(uv, (v) => v / 2048),
        2,
      ),
    )
    const bytes = (span: Span) => new Uint8Array(data, start + span[0], span[1])
    if (mesh.color) shape.setAttribute('color', new BufferAttribute(bytes(mesh.color), 4, true))
    if (mesh.normal) {
      const normal = new Int8Array(data, start + mesh.normal[0], mesh.normal[1])
      shape.setAttribute('normal', new BufferAttribute(normal, 4, true))
    }
    if (mesh.bones && mesh.weights) {
      shape.setAttribute('skinIndex', new BufferAttribute(bytes(mesh.bones), 4))
      shape.setAttribute('skinWeight', new BufferAttribute(bytes(mesh.weights), 4, true))
    }
    shape.setIndex(
      new BufferAttribute(new Uint16Array(data, start + mesh.index[0], mesh.index[1]), 1),
    )
    shapes.set(mesh.name, shape)
  }
  return { pack, shapes }
}
