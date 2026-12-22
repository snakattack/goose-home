import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  DataTexture,
  DoubleSide,
  Euler,
  BufferAttribute,
  Group,
  LatheGeometry,
  LinearFilter,
  LinearMipmapLinearFilter,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Quaternion,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Materials } from '../scene/materials'

type Finish =
  | 'solid'
  | 'fabric'
  | 'voile'
  | 'wool'
  | 'boucle'
  | 'leaf'
  | 'stone'
  | 'oak'
  | 'metal'
  | 'ceramic'
  | 'glass'
  | 'light'
  | 'contact'
export type Paint = string | { finish: Finish; color: string }
export type Triple = [number, number, number]

export const fabric = (color: string): Paint => ({ finish: 'fabric', color })
export const wool = (color: string): Paint => ({ finish: 'wool', color })
export const boucle = (color: string): Paint => ({ finish: 'boucle', color })
export const oak = (color = '#ffffff'): Paint => ({ finish: 'oak', color })
export const stone = (color = '#f5f3ef'): Paint => ({ finish: 'stone', color })
export const metal = (color = '#393432'): Paint => ({ finish: 'metal', color })
export const ceramic = (color: string): Paint => ({ finish: 'ceramic', color })
export const light: Paint = { finish: 'light', color: '#fff4d9' }
export const glass: Paint = { finish: 'glass', color: '#a0bac1' }
export const tau = Math.PI * 2
export const sides = [-1, 1] as const

type ReflectionKind = 'round' | 'mirror' | 'screen'

/** A unit plane at the front of the backing. Follows all edits to the item. */
export class ReflectionAnchor extends Object3D {
  constructor(readonly kind: ReflectionKind) {
    super()
  }
}

// Parametric cloth and foliage share a grid. UVs are in metres on cloth.
export function surface(
  columns: number,
  rows: number,
  sample: (
    u: number,
    v: number,
  ) => [x: number, y: number, z: number, s: number, t: number, shade?: number, opacity?: number],
) {
  const shape = new PlaneGeometry(1, 1, columns, rows)
  const pos = shape.getAttribute('position')
  const uv = shape.getAttribute('uv')
  const shade = new Float32Array(pos.count * 2)
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z, s, t, brightness = 1, opacity = 1] = sample(uv.getX(i), uv.getY(i))
    pos.setXYZ(i, x, y, z)
    uv.setXY(i, s, t)
    shade[2 * i] = brightness
    shade[2 * i + 1] = opacity
  }
  shape.setAttribute('shade', new BufferAttribute(shade, 2))
  shape.computeVertexNormals()
  return shape
}

function leafMaterial() {
  // A single two-sided map. Lateral veins branch upwards from the midrib.
  const w = 128
  const h = 256
  const pixels = new Uint8Array(w * h * 4).fill(255)
  for (let i = 0; i < w * h; i++) {
    const x = Math.abs(((i % w) + 0.5) / w - 0.5) * 2
    const y = Math.floor(i / w) / h
    const vein = y * 9 - 1.35 * x + x * x * 0.52 + 0.12 * Math.sin(y * 21)
    const rib = x < 0.048 * (1.08 - y)
    const band = 0.5 + 0.5 * Math.cos(tau * vein)
    const grain = 8 * Math.sin(0.58 * i) + 9 * Math.sin(91 * x + y * 16)
    const value = rib ? 248 : 112 + (75 - 39 * x) * band ** 3 + grain
    pixels[i * 4] = Math.min(255, value * 1.12)
    pixels[i * 4 + 1] = value
    pixels[i * 4 + 2] = value * 0.9
  }
  const map = new DataTexture(pixels, w, h)
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.generateMipmaps = map.needsUpdate = true
  return new MeshStandardMaterial({
    map,
    roughness: 0.43,
    side: DoubleSide,
    emissiveMap: map,
    emissive: '#2b3814',
  })
}

function contactMaterial() {
  // One small soft-edged texture for every footprint, including tabletops.
  const size = 64
  const rgba = new Uint8Array(size * size * 4).fill(255)
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const u = ((i + 0.5) / size) * 2 - 1
      const v = ((j + 0.5) / size) * 2 - 1
      const r = (u ** 4 + v ** 4) ** 0.25
      const falloff = Math.min(1, Math.max(0, (1 - r) * 2))
      rgba[(j * size + i) * 4 + 3] = 255 * falloff ** 2 * (3 - 2 * falloff)
    }
  }
  const map = new DataTexture(rgba, size, size)
  map.magFilter = map.minFilter = LinearFilter
  map.needsUpdate = true
  return new MeshBasicMaterial({ map, vertexColors: true, transparent: true, depthWrite: false })
}

function makePalette(materials: Materials) {
  const palette = {
    solid: materials.solid('#ffffff', 0.62).clone(),
    oak: materials.finish('oak', '#ffffff').clone(),
    fabric: materials.finish('fabric', '#ffffff').clone(),
    voile: materials.finish('fabric').clone(),
    wool: materials.finish('wool').clone(),
    boucle: materials.finish('boucle').clone(),
    leaf: leafMaterial(),
    stone: materials.finish('stone', '#ffffff').clone(),
    metal: materials.solid('#ffffff', 0.26, 0.59).clone(),
    ceramic: materials.solid('#ffffff', 0.18).clone(),
    light: new MeshStandardMaterial({ emissive: '#ffcb83', emissiveIntensity: 0.22 }),
    glass: new MeshStandardMaterial({
      roughness: 0.045,
      transparent: true,
      opacity: 0.075,
      side: DoubleSide,
      depthWrite: false,
    }),
    contact: contactMaterial(),
  }
  for (const [name, material] of Object.entries(palette)) {
    material.name = 'furniture-' + name
    material.userData.shared = true
    material.vertexColors = true
  }
  palette.fabric.side = palette.boucle.side = palette.wool.side = DoubleSide
  // A single pass for both sheer panels. Reuse the cotton weave for transmitted light.
  const { voile } = palette
  voile.side = DoubleSide
  voile.forceSinglePass = true
  voile.transparent = true
  voile.depthWrite = false
  voile.normalScale.setScalar(0.21)
  voile.emissiveMap = voile.map
  voile.emissive.set('#e9f2ff')
  // Preserve the reflective rim at grazing angles without another scene render for refraction.
  palette.glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `float grazing = 1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0);
      diffuseColor.a += 0.63 * pow(grazing, 4.0);
      #include <opaque_fragment>`,
    )
  }
  // The source stone is warm travertine. Neutralise the yellow cast on the counters.
  palette.stone.color.setRGB(1.59, 2.05, 2.89)
  palette.stone.roughness = 0.53
  return palette
}

const palettes = new WeakMap<Materials, ReturnType<typeof makePalette>>()

function getPalette(materials: Materials) {
  let palette = palettes.get(materials)
  if (!palette) {
    palette = makePalette(materials)
    palettes.set(materials, palette)
    const shared = palette
    // The scene owns all base materials. Mirror its lifetime for our batch variants.
    const base = materials.solid('#ffffff', 0.62)
    function release() {
      base.removeEventListener('dispose', release)
      shared.contact.map?.dispose()
      shared.leaf.map?.dispose()
      Object.values(shared).forEach((material) => material.dispose())
      palettes.delete(materials)
    }
    base.addEventListener('dispose', release)
  }
  return palette
}

export function setFurnitureLighting(materials: Materials, night: boolean) {
  const { light, voile } = getPalette(materials)
  light.emissiveIntensity = night ? 2.1 : 0.22
  voile.emissiveIntensity = night ? 0 : 1
}

// Keep the weave and the wood grain approximately the same size on all box faces.
function boxUVs(shape: BufferGeometry, [w, h, d]: Triple) {
  const uv = shape.getAttribute('uv')
  for (let i = 0; i < uv.count; i++) {
    const axis = Math.floor((i * 3) / uv.count)
    const width = axis === 0 ? d : w
    const height = axis === 1 ? d : h
    const u = uv.getX(i) * width
    const v = uv.getY(i) * height
    if (width < height) uv.setXY(i, v, u)
    else uv.setXY(i, u, v)
  }
}

/** Local furniture coordinates are metres, centred on each footprint. */
export class Model {
  private readonly batches = new Map<Finish, BufferGeometry[]>()
  private readonly group = new Group()

  constructor(
    readonly w: number,
    readonly d: number,
    readonly h: number,
    private readonly color?: string,
    readonly seed = 0,
  ) {}

  tint(fallback: string) {
    return this.color ?? fallback
  }

  reflective(kind: ReflectionKind, color: string, at: Triple, size: Triple) {
    const [w, h, d] = size
    if (kind === 'round') this.cylinder(metal(color), at, w / 2, d, w / 2, [Math.PI / 2, 0, 0], 36)
    else this.box(metal(color), at, size)
    const anchor = new ReflectionAnchor(kind)
    anchor.position.set(at[0], at[1], at[2] + d / 2 + 0.001)
    anchor.scale.set(w, h, 1)
    this.group.add(anchor)
  }

  // Keep one draw call per finish per editable item, independent of detail count.
  add(shape: BufferGeometry, paint: Paint, at: Triple, rotation?: Triple, opacity = 1) {
    const finish = typeof paint === 'string' ? 'solid' : paint.finish
    const color = new Color(typeof paint === 'string' ? paint : paint.color)
    if (finish === 'stone') {
      // Sample the middle of a single slab so tile joints never cross a worktop.
      const uv = shape.getAttribute('uv')
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, 0.11 + 0.5 * uv.getX(i), 0.81 + 0.27 * uv.getY(i))
    }
    if (rotation) shape.applyQuaternion(new Quaternion().setFromEuler(new Euler(...rotation)))
    shape.translate(...at)
    const count = shape.getAttribute('position').count
    const shade = shape.getAttribute('shade')
    const colors = new Float32Array(count * 4)
    for (let i = 0; i < count; i++) {
      const value = shade?.getX(i) ?? 1
      colors[i * 4] = color.r * value
      colors[i * 4 + 1] = color.g * value
      colors[i * 4 + 2] = color.b * value
      colors[i * 4 + 3] = opacity * (shade?.getY(i) ?? 1)
    }
    shape.deleteAttribute('shade')
    shape.setAttribute('color', new BufferAttribute(colors, 4))
    if (!shape.index) shape.setIndex([...Array(count).keys()])
    const batch = this.batches.get(finish)
    if (batch) batch.push(shape)
    else this.batches.set(finish, [shape])
  }

  box(paint: Paint, at: Triple, size: Triple, radius = 0, rotation?: Triple) {
    const shape = radius
      ? new RoundedBoxGeometry(...size, radius > 0.04 ? 2 : 1, radius)
      : new BoxGeometry(...size)
    if (typeof paint !== 'string' && paint.finish !== 'stone') boxUVs(shape, size)
    this.add(shape, paint, at, rotation)
  }

  oval(paint: Paint, at: Triple, size: Triple, rotation?: Triple, segments = 16) {
    const shape = new SphereGeometry(0.5, segments, Math.max(6, Math.round(segments / 2)))
    this.add(shape.scale(...size), paint, at, rotation)
  }

  cylinder(
    paint: Paint,
    at: Triple,
    radius: number,
    height: number,
    foot = radius,
    rotation?: Triple,
    segments = 20,
  ) {
    this.add(new CylinderGeometry(radius, foot, height, segments), paint, at, rotation)
  }

  // Pairs describe a vertical cross section, starting at the bottom outer edge.
  vessel(paint: Paint, at: Triple, profile: [number, number][], segments = 24) {
    const points = profile.map(([x, y]) => new Vector2(x, y))
    this.add(new LatheGeometry(points, segments), paint, at)
  }

  rod(paint: Paint, a: Triple, b: Triple, r: number, foot = r) {
    const from = new Vector3(...a)
    const delta = new Vector3(...b).sub(from)
    const mid = from.addScaledVector(delta, 0.5)
    const shape = new CylinderGeometry(r, foot, delta.length(), 8)
    shape.applyQuaternion(
      new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), delta.normalize()),
    )
    this.add(shape, paint, [mid.x, mid.y, mid.z])
  }

  line(paint: Paint, controls: Triple[], radius: number, closed = false) {
    const path = new CatmullRomCurve3(
      controls.map((v) => new Vector3(...v)),
      closed,
    )
    const shape = new TubeGeometry(path, controls.length * 3, radius, 6, closed)
    this.add(shape, paint, [0, 0, 0])
  }

  shadow(w: number, d: number, opacity = 0.27, x = 0, z = 0, y = 0.016) {
    const shape = new PlaneGeometry(w, d).rotateX(-Math.PI / 2)
    this.add(shape, { finish: 'contact', color: '#24190f' }, [x, y, z], undefined, opacity)
  }

  build(materials: Materials) {
    const palette = getPalette(materials)
    for (const [finish, parts] of this.batches) {
      const geometry = parts.length > 1 ? mergeGeometries(parts) : parts[0]
      const mesh = new Mesh(geometry, palette[finish])
      mesh.castShadow = !mesh.material.transparent && finish !== 'light'
      mesh.receiveShadow = finish !== 'contact' && finish !== 'light'
      if (finish === 'contact') mesh.userData.contactShadow = true
      this.group.add(mesh)
    }
    return this.group
  }
}
