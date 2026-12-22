import {
  NeutralToneMapping,
  Plane,
  Raycaster,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
  type Object3D,
} from 'three'
import { buildApartment } from '../apartment/build'
import { roomAt, rooms } from '../apartment/plan'
import type { Opening, Room, Wall } from '../apartment/types'
import { designWalls, spec, type Design } from '../editor/design'
import { setFurnitureLighting } from '../furniture/build'
import type { FurnitureItem } from '../furniture/types'
import { Walk } from '../walk'
import { movableDoor } from '../walk/blocks'
import { nearbyDoor } from '../walk/nearby'
import { Cameras, type Mode } from './cameras'
import { Daylight } from './daylight'
import { Items, release } from './items'
import { Shading } from './shading'
import { Lighting } from './lighting'
import { Materials, type Quality } from './materials'
import { Reflections } from './reflections'

const floorPlane = new Plane(new Vector3(0, 1, 0), 0)
const entry = rooms.find((r) => r.id === 'entry')!

interface Swing {
  wall: Wall
  opening: Opening
  target: number
}

export class World {
  private renderer: WebGLRenderer
  private stage = new Scene()
  private raycaster = new Raycaster()
  private dirty = true
  private refineAt = Infinity
  private materials: Materials
  private shading: Shading
  private daylight = new Daylight()
  private reflections = new Reflections()
  private lighting: Lighting
  private walk: Walk
  private architecture?: ReturnType<typeof buildApartment>
  private walls: Wall[] = []
  private doors = new Map<string, number>()
  private swings = new Map<string, Swing>()
  private lastTick = 0
  private design: Design
  private previewFinishes = false
  readonly cameras: Cameras
  readonly items: Items
  readonly canvas: HTMLCanvasElement
  onRender = () => {}
  message: (text: string) => void = () => {}
  mode: Mode = 'cut'
  quality: Quality
  night = false
  cutHeight = 1150
  furniture = true
  decor = true
  editing = false
  dimensions = false

  constructor(canvas: HTMLCanvasElement, stick: HTMLElement, design: Design, quality: Quality) {
    this.design = design
    this.quality = quality
    this.canvas = canvas
    this.renderer = new WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    })
    this.renderer.toneMapping = NeutralToneMapping
    this.shading = new Shading(this.renderer)
    this.cameras = new Cameras(canvas, this.draw)
    this.walk = new Walk(this.cameras.eye, canvas, stick)
    this.materials = new Materials(quality, this.invalidate)
    this.items = new Items(this.invalidate)
    this.stage.add(this.items.group)
    this.lighting = new Lighting(this.stage, this.renderer, this.invalidate)
    this.rebuild()
    this.resize()
    this.updateLight()
    window.addEventListener('resize', () => this.resize())
    this.renderer.setAnimationLoop(this.tick)
  }

  private draw = () => {
    this.dirty = true
  }
  private invalidate = () => {
    this.renderer.shadowMap.needsUpdate = true
    this.draw()
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas
    const sizeLimit = Math.sqrt(
      { mobile: 1_250_000, standard: 2_500_000, high: 5_000_000 }[this.quality] / (w * h),
    )
    this.renderer.setPixelRatio(
      Math.min(
        devicePixelRatio,
        { mobile: 1.25, standard: 1.65, high: 2.5 }[this.quality],
        sizeLimit,
      ),
    )
    this.renderer.setSize(w, h, false)
    this.cameras.resize(w, h, this.editing, this.dimensions)
    this.draw()
  }

  setQuality(quality: Quality) {
    if (this.quality === quality) return
    this.quality = quality
    this.reflections.clear()
    this.items.clear()
    this.materials.dispose()
    this.materials = new Materials(quality, this.invalidate)
    this.rebuild()
    this.resize()
    this.updateLight()
  }

  updateLight() {
    const night = this.mode !== 'plan' && this.night
    this.lighting.set(this.mode, night, this.quality, this.items.group)
    setFurnitureLighting(this.materials, night)
    this.invalidate()
  }

  private visibleItems() {
    return this.design.items.filter((item) => {
      const { decor, overhead } = spec(item)
      if (overhead && this.mode !== 'walk') return false
      if (
        this.mode === 'cut' &&
        ((item.kind === 'curtain' && this.cutHeight < 2600) ||
          (item.kind === 'art' && this.cutHeight < 2100))
      )
        return false
      return this.editing || (decor ? this.decor : this.furniture)
    })
  }

  get activeWalls() {
    return this.walls
  }

  private buildWalls() {
    if (this.architecture) release(this.architecture.group)
    this.architecture = buildApartment(this.walls, this.materials, {
      mode: this.mode,
      cutHeight: this.cutHeight,
      wallColor: this.design.wallColor,
      floors: this.design.floors,
      previewFinishes: this.previewFinishes,
    })
    for (const [id, ratio] of this.doors) this.architecture.setDoor(id, ratio)
    this.stage.add(this.architecture.group)
    this.invalidate()
  }

  setCutHeight(value: number) {
    this.cutHeight = value
    if (this.mode === 'cut') {
      this.buildWalls()
      this.refreshItems()
    }
  }

  showFinishes(enabled: boolean) {
    if (this.previewFinishes === enabled) return
    this.previewFinishes = enabled
    this.buildWalls()
  }

  rebuild(design = this.design) {
    this.design = design
    this.walls = designWalls(design)
    for (const wall of this.walls)
      for (const o of wall.openings ?? []) {
        if (movableDoor(o.kind) && !this.doors.has(o.id)) this.doors.set(o.id, 1)
      }
    this.buildWalls()
    this.refreshItems()
  }

  refreshItems() {
    this.reflections.clear()
    this.items.sync(
      this.visibleItems(),
      this.materials,
      this.mode === 'cut' ? this.cutHeight : this.mode === 'plan' ? 1150 : undefined,
    )
    this.invalidate()
  }

  enter(mode: Mode, room?: Room) {
    if (mode === 'walk') {
      if (!this.walk.enter(room ?? entry, this.walls, this.visibleItems(), this.doors)) {
        this.message('Нет свободного места для входа. Освободите проход в редакторе.')
        return false
      }
    } else this.walk.leave()
    this.previewFinishes = false
    this.mode = mode
    this.cameras.setMode(mode, room)
    this.buildWalls()
    this.refreshItems()
    this.updateLight()
    return true
  }

  get doorAction() {
    if (this.mode !== 'walk') return
    const { position, rotation } = this.cameras.eye
    const id = nearbyDoor(
      this.walls,
      { x: position.x * 1000, z: position.z * 1000 },
      {
        x: -Math.sin(rotation.y),
        z: -Math.cos(rotation.y),
      },
    )
    if (id) return { id, open: this.doorState(id) > 0.5 }
  }

  private doorState(id: string) {
    return this.swings.get(id)?.target ?? this.doors.get(id) ?? 1
  }

  private ray(x: number, y: number) {
    this.cameras.active.updateMatrixWorld()
    this.raycaster.setFromCamera(
      new Vector2((2 * x) / this.canvas.clientWidth - 1, 1 - (2 * y) / this.canvas.clientHeight),
      this.cameras.active,
    )
    return this.raycaster
  }

  point(x: number, y: number) {
    const p = this.ray(x, y).ray.intersectPlane(floorPlane, new Vector3())
    return p ? { x: p.x * 1000, z: p.z * 1000 } : undefined
  }

  private hit(x: number, y: number, objects: Object3D[], key: string) {
    // Edits and undo can be followed by a click before the next rendered frame.
    for (const object of objects) object.updateWorldMatrix(true, true)
    const nearest = this.ray(x, y)
      .intersectObjects(objects, true)
      .find((hit) => !hit.object.userData.contactShadow)
    let object: Object3D | null = nearest?.object ?? null
    while (object) {
      if (typeof object.userData[key] === 'string') return object.userData[key] as string
      object = object.parent
    }
  }

  pickItem(x: number, y: number) {
    return this.hit(x, y, [this.items.group], 'itemId')
  }

  pickRoom(x: number, y: number) {
    // In an oblique view a tall object's projection may cover another room's floor.
    if (this.mode === 'cut' && this.architecture) {
      const id = this.hit(x, y, [this.architecture.group, this.items.group], 'itemId')
      const item = id && this.design.items.find((i) => i.id === id)
      if (item) return roomAt(item.x, item.z)
    }
    const p = this.point(x, y)
    return p && roomAt(p.x, p.z)
  }

  clickDoor(x: number, y: number) {
    if (!this.architecture) return
    const id = this.hit(x, y, [this.architecture.group, this.items.group], 'doorId')
    if (id) this.toggleDoor(id)
  }

  toggleDoor(id: string) {
    for (const wall of this.walls) {
      const opening = wall.openings?.find((o) => o.id === id)
      if (!opening) continue
      const target = this.doorState(id) > 0.5 ? 0 : 1
      if (!this.walk.canSwing(wall, opening, target)) {
        this.message('Сделайте шаг назад, чтобы дверь могла повернуться')
        return
      }
      this.swings.set(id, { wall, opening, target })
      return
    }
  }

  preview(item: FurnitureItem) {
    this.items.move(item)
    this.draw()
  }

  private tick = (now: number) => {
    const dt = Math.min(0.12, (now - this.lastTick) / 1000)
    this.lastTick = now
    this.cameras.tick(now)
    if (this.mode === 'walk' && this.walk.tick(dt)) this.draw()
    for (const [id, { target, wall, opening }] of this.swings) {
      const current = this.doors.get(id) ?? 1
      const ratio =
        current + Math.sign(target - current) * Math.min(Math.abs(target - current), dt * 2.5)
      if (!this.walk.canSwing(wall, opening, ratio)) {
        this.swings.delete(id)
        this.draw()
        this.message('Сделайте шаг назад, чтобы дверь могла повернуться')
        continue
      }
      this.doors.set(id, ratio)
      this.architecture?.setDoor(id, ratio)
      if (ratio === target) this.swings.delete(id)
      this.invalidate()
    }
    if (!this.dirty) {
      if (now >= this.refineAt && !this.shading.refine(this.stage, this.cameras.eye))
        this.refineAt = Infinity
      return
    }
    this.dirty = false
    const detailed =
      this.mode === 'walk' &&
      this.quality === 'high' &&
      this.renderer.extensions.has('EXT_color_buffer_float')
    if (detailed) this.reflections.update(this.items.group, this.cameras.eye)
    this.daylight.update(this.stage, this.walls, this.doors, this.mode === 'walk' && !this.night)
    this.shading.render(this.stage, this.cameras.active, this.quality, this.mode)
    this.refineAt = detailed ? performance.now() + 350 : Infinity
    this.onRender()
  }
}
