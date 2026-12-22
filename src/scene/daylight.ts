import {
  DataTexture,
  Group,
  LinearFilter,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  type Scene,
} from 'three'
import { planBounds, wallPoint } from '../apartment/plan'
import { heights, type Point, type Wall } from '../apartment/types'
import { windowExtent } from '../apartment/windows'

const [left, top, right, bottom] = planBounds
const columns = 160
const rows = 128
const samples = 7
const centerHeight = (heights.sill + heights.window / 2) / 1000

interface Aperture extends Point {
  area: number
  width: number
  axis: Wall['axis']
}

// Treat the internal glazed balcony door as a light-transmitting opening. Only
// the outer panes contribute daylight, avoiding a second source in the bedroom.
function skySamples(walls: Wall[]) {
  const sources: Aperture[] = []
  for (const wall of walls) {
    if (!wall.exterior || wall.openings?.some((o) => o.kind === 'balcony')) continue
    for (const o of wall.openings ?? []) {
      if (o.kind !== 'window') continue
      const { sill, head } = windowExtent(o)
      const step = (o.end - o.start) / samples
      const area = (step * (head - sill)) / 1e6
      for (let i = 0; i < samples; i++)
        sources.push({
          ...wallPoint(wall, o.start + step * (i + 0.5)),
          area,
          width: step,
          axis: wall.axis,
        })
    }
  }
  return sources
}

// Each sample represents a strip of glass. Project its width onto the wall
// and integrate the visible part rather than casting hard stripes across a room.
function through(walls: Wall[], x: number, z: number, source: Aperture) {
  const dx = source.x - x,
    dz = source.z - z
  let doors: string[] | undefined
  let transmission = 1
  for (const wall of walls) {
    const alongX = wall.axis === 'x'
    const u = alongX ? (wall.at - z) / dz : (wall.at - x) / dx
    if (!(u > 0 && u < 1)) continue
    const hit = alongX ? x + dx * u : z + dz * u
    const radius = 0.5 * source.width * u + 180 * (1 - u)
    const lo = hit - radius,
      hi = hit + radius
    if (hi <= wall.start || lo >= wall.end) continue
    let visible = Math.max(0, wall.start - lo) + Math.max(0, hi - wall.end)
    if (wall.openings)
      for (const o of wall.openings) {
        const aperture = Math.min(hi, o.end) - Math.max(lo, o.start)
        if (aperture <= 0 || o.kind === 'entrance') continue
        if (o.kind === 'door') (doors ??= []).push(o.id)
        visible += aperture
      }
    if (visible === 0) return
    transmission *= visible / (2 * radius)
  }
  return { doors, transmission }
}

interface Light {
  index: number
  strength: number
  dx: number
  dz: number
  slope: number
}

function add(data: Float32Array, light: Light, transmission: number) {
  const { index, strength, dx, dz, slope } = light
  const energy = strength * transmission
  data[index] += energy
  data[index + 1] += energy * dx
  data[index + 2] += energy * dz
  data[index + 3] += energy * slope
}

/** Cache visibility for a static floor plan. Door motion only affects the small
 * subset of rays passing through a doorway, irrespective of camera movement. */
export class DaylightField {
  private readonly direct = new Float32Array(columns * rows * 4)
  private readonly total = new Float32Array(this.direct.length)
  private readonly portals: (Light & { doors: string[] })[] = []
  readonly image = { data: new Uint8Array(this.direct.length), width: columns, height: rows }

  constructor(walls: Wall[]) {
    const sources = skySamples(walls)
    for (let j = 0; j < rows; j++) {
      const z = top + ((j + 0.5) * (bottom - top)) / rows
      for (let i = 0; i < columns; i++) {
        const x = left + ((i + 0.5) * (right - left)) / columns
        const index = 4 * (j * columns + i)
        for (const source of sources) {
          const dx = (source.x - x) / 1000,
            dz = (source.z - z) / 1000
          const squared = dx * dx + dz * dz
          if (squared > 64) continue
          const path = through(walls, x, z, source)
          if (!path) continue
          const distance = Math.max(0.1, Math.sqrt(squared))
          const incidence = Math.abs(source.axis === 'x' ? dz : dx) / distance
          const contribution = {
            index,
            strength:
              (path.transmission * source.area * (0.25 + 0.75 * incidence)) / (1.5 + squared),
            dx: dx / distance,
            dz: dz / distance,
            slope: 1 / Math.sqrt(1 + squared),
          }
          if (path.doors) this.portals.push({ ...contribution, doors: path.doors })
          else add(this.direct, contribution, 1)
        }
      }
    }
  }

  update(doors: ReadonlyMap<string, number>) {
    const data = this.total,
      dest = this.image.data
    data.set(this.direct)
    for (const light of this.portals) {
      let transmission = 1
      for (const id of light.doors) transmission *= doors.get(id) ?? 1
      add(data, light, transmission)
    }
    // Store irradiance, mean horizontal direction and inverse source range.
    for (let i = 0; i < data.length; i += 4) {
      const energy = Math.max(0.0001, data[i])
      dest[i] = Math.min(255, Math.round(energy * 100))
      dest[i + 1] = Math.round(127.5 * (1 + data[i + 1] / energy))
      dest[i + 2] = Math.round(127.5 * (1 + data[i + 2] / energy))
      dest[i + 3] = Math.round((255 * data[i + 3]) / energy)
    }
  }
}

const gradient = /* glsl */ `
  if (daylightEnabled) {
    vec3 n = inverseTransformDirection(geometryNormal, viewMatrix);
    vec3 point = cameraPosition - vViewPosition * mat3(viewMatrix);
    vec2 uv = (point.xz + n.xz * 0.04 - vec2(${left / 1000},${top / 1000})) / vec2(${(right - left) / 1000},${(bottom - top) / 1000});
    vec4 light = texture2D(daylightField, uv);
    float rise = (${centerHeight} - point.y) * light.a;
    vec3 toWindow = normalize(vec3(light.g*2.0-1.0, rise, light.b*2.0-1.0));
    float incidence = max(0.0, dot(n, toWindow));
    float sky = light.r * 2.55 / (1.0 + 0.54 * rise * rise);
    // Cooler light from the sky, with softer warm fill from interior surfaces.
    irradiance += sky * (vec3(3.45,3.65,4.04)*incidence + vec3(1.02,0.94,0.83));
    // A window subtends a larger angle up close. Broaden the reflected lobe
    // with the material roughness before Three applies its Fresnel response.
    if (sky > 0.0 && incidence > 0.0 && material.roughness < 0.75) {
      vec3 reflected = inverseTransformDirection(reflect(-geometryViewDir, geometryNormal), viewMatrix);
      float blur = material.roughness * material.roughness;
      float spread = 0.02 + 0.28 * light.a * light.a + blur * blur;
      float power = sky * exp((dot(reflected, toWindow) - 1.0) / spread) / spread;
      radiance += vec3(0.64,0.70,0.82) * power * (1.0 - smoothstep(0.45,0.75,material.roughness));
    }
  }
  #include <lights_fragment_end>
`

export class Daylight {
  private readonly map = new DataTexture()
  private readonly enabled = { value: false }
  private readonly lastDoors = new Map<string, number>()
  private field?: DaylightField
  private walls?: Wall[]
  private scene?: Scene

  constructor() {
    this.map.minFilter = this.map.magFilter = LinearFilter
  }

  private readonly compile: MeshStandardMaterial['onBeforeCompile'] = (shader) => {
    shader.uniforms.daylightEnabled = this.enabled
    shader.uniforms.daylightField = { value: this.map }
    shader.fragmentShader =
      'uniform bool daylightEnabled; uniform sampler2D daylightField;\n' +
      shader.fragmentShader.replace('#include <lights_fragment_end>', gradient)
  }

  private readonly added = ({ child }: { child: Object3D }) => child.traverse(this.attach)
  private readonly attach = (obj: Object3D) => {
    if (obj instanceof Group || obj === this.scene) obj.addEventListener('childadded', this.added)
    if (!(obj instanceof Mesh)) return
    const mat = obj.material
    if (
      mat instanceof MeshStandardMaterial &&
      !mat.transparent &&
      mat.onBeforeCompile !== this.compile
    ) {
      mat.onBeforeCompile = this.compile
      mat.needsUpdate = true
    }
  }

  update(scene: Scene, walls: Wall[], doors: ReadonlyMap<string, number>, enabled: boolean) {
    this.enabled.value = enabled
    if (!enabled) return
    if (!this.scene) {
      this.scene = scene
      scene.traverse(this.attach)
    }
    let changed = walls !== this.walls || doors.size !== this.lastDoors.size
    if (changed) this.lastDoors.clear()
    for (const [id, ratio] of doors) {
      if (this.lastDoors.get(id) !== ratio) changed = true
      this.lastDoors.set(id, ratio)
    }
    if (!changed) return
    if (!this.field || this.walls !== walls) {
      this.walls = walls
      this.field = new DaylightField(walls)
    }
    this.field.update(doors)
    this.map.image = this.field.image
    this.map.needsUpdate = true
  }

  dispose() {
    this.scene?.traverse((obj) => {
      obj.removeEventListener('childadded', this.added)
      if (obj instanceof Mesh && obj.material.onBeforeCompile === this.compile) {
        obj.material.onBeforeCompile = MeshStandardMaterial.prototype.onBeforeCompile
        obj.material.needsUpdate = true
      }
    })
    this.map.dispose()
  }
}
