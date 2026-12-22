import {
  MathUtils,
  MOUSE,
  OrthographicCamera,
  PerspectiveCamera,
  Spherical,
  TOUCH,
  Vector3,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { planBounds, walls } from '../apartment/plan'
import type { Point, Room } from '../apartment/types'

export type Mode = 'cut' | 'plan' | 'walk'
export const homeAngle = 0.49

function corners([l, t, r, b]: number[]) {
  return [
    [l, t],
    [l, b],
    [r, b],
    [r, t],
  ].map(([x, z]) => new Vector3(x / 1000, 0, z / 1000))
}

const outline = walls
  .filter((w) => w.exterior)
  .flatMap((w) => {
    const a = w.at - w.thickness / 2,
      b = w.at + w.thickness / 2
    return corners(w.axis === 'x' ? [w.start, a, w.end, b] : [a, w.start, b, w.end])
  })
const planOutline = corners([planBounds[0], planBounds[1], planBounds[2], planBounds[3] + 720])

interface Frame {
  target: Vector3
  zoom: number
  azimuth: number
  polar: number
}

export class Cameras {
  private orbit = new OrthographicCamera(-1, 1, 1, -1, 0.05, 130)
  readonly eye = new PerspectiveCamera(72, 1, 0.023, 150)
  readonly controls: OrbitControls
  private transition?: { start: number; from: Frame; to: Frame }
  private mode: Mode = 'cut'
  private focus?: Room
  private width = 0
  private height = 0
  private editor = false
  private dimensions = false
  private angle = homeAngle
  private incline = 0.725
  private redraw: () => void

  constructor(canvas: HTMLCanvasElement, redraw: () => void) {
    this.redraw = redraw
    this.orbit.position.set(18, 22, 25)
    const controls = (this.controls = new OrbitControls(this.orbit, canvas))
    controls.addEventListener('change', redraw)
    controls.addEventListener('start', () => {
      this.transition = undefined
    })
    controls.maxPolarAngle = 1.415
    controls.zoomToCursor = true
    controls.zoomSpeed = 0.86
    controls.rotateSpeed = 0.69
    controls.screenSpacePanning = true
  }

  get active() {
    return this.mode === 'walk' ? this.eye : this.orbit
  }
  get azimuth() {
    return this.controls.getAzimuthalAngle()
  }
  get zoom() {
    return this.orbit.zoom
  }

  resize(width: number, height: number, editor: boolean, dimensions: boolean) {
    if (!width || !height) return
    this.width = width
    this.height = height
    this.editor = editor
    this.dimensions = dimensions
    this.orbit.top = height / 2
    this.orbit.bottom = -height / 2
    this.orbit.left = -width / 2
    this.orbit.right = width / 2
    // Shift the frame down while keeping verticals parallel at the initial eye level.
    const aspect = width / height
    const horizontalFit = 2 * Math.atan(Math.tan(Math.PI * 0.261) / aspect)
    this.eye.fov = MathUtils.clamp(MathUtils.radToDeg(horizontalFit), 52, 85)
    this.eye.setViewOffset(width, height, 0, height * 0.107, width, height)
    this.fit(false)
  }

  setMode(mode: Mode, room?: Room) {
    const prev = this.mode
    this.mode = mode
    const plan = mode === 'plan'
    this.controls.enabled = mode !== 'walk'
    this.controls.enableRotate = !plan
    this.controls.mouseButtons.LEFT = plan ? MOUSE.PAN : MOUSE.ROTATE
    this.controls.touches.ONE = plan ? TOUCH.PAN : TOUCH.ROTATE
    this.focus = room
    this.angle = homeAngle
    this.incline = 0.725
    // A plan must always be orthogonal, including if a gesture interrupts a transition.
    this.transition = undefined
    this.fit(prev === 'plan' && mode === 'cut')
  }

  view(room?: Room, angle = homeAngle, incline = 0.725) {
    this.focus = room
    this.angle = angle
    this.incline = incline
    this.fit(true)
  }

  private frame(): Frame {
    const plan = this.mode === 'plan'
    const portrait = this.height > this.width * 1.3
    const azimuth = plan ? 0 : portrait && this.angle === homeAngle ? -1.32 : this.angle
    const polar = plan ? 0.000001 : portrait && this.angle === homeAngle ? 0.63 : this.incline
    const outlinePoints = this.focus
      ? this.focus.rects.flatMap(corners)
      : plan
        ? planOutline
        : outline
    const right = new Vector3(Math.cos(azimuth), 0, -Math.sin(azimuth))
    const up = new Vector3(
      -Math.sin(azimuth) * Math.cos(polar),
      Math.sin(polar),
      -Math.cos(azimuth) * Math.cos(polar),
    )
    const xs = outlinePoints.map((p) => p.dot(right)),
      ys = outlinePoints.map((p) => p.dot(up))
    const l = Math.min(...xs),
      r = Math.max(...xs),
      b = Math.min(...ys),
      t = Math.max(...ys) + (plan ? 0 : 1.45 * Math.sin(polar))
    const narrow = this.width < 760
    const compact = this.width >= 560 && this.height <= 580
    const panel = this.editor && (!narrow || compact) ? (compact ? 307 : 355) : 0
    const padX = compact || this.editor ? 20 : narrow ? 14 : 82
    const padTop = compact ? 65 : narrow ? 138 : 105
    const padBottom = compact
      ? this.editor
        ? 14
        : 69
      : this.editor
        ? narrow
          ? Math.min(this.height * 0.4, 330) + 32
          : 30
        : narrow
          ? 154
          : 119
    const extra = plan && this.dimensions && !this.editor ? (narrow || compact ? 21 : 40) : 0
    const width = Math.max(100, this.width - panel - 2 * (padX + extra))
    const height = Math.max(100, this.height - padTop - padBottom - 2 * extra)
    const zoom = Math.min(width / (r - l), height / (t - b)) * (this.focus ? 0.8 : 0.98)
    // Offset the camera target for the editor sheet without moving the actual model.
    const target = new Vector3()
      .addScaledVector(right, (l + r) / 2 + panel / (2 * zoom))
      .addScaledVector(up, (t + b) / 2 + (padTop - padBottom) / (2 * zoom))
    return { target, zoom, polar, azimuth }
  }

  private fit(animate: boolean) {
    if (!this.width || this.mode === 'walk') return
    const to = this.frame()
    const from = {
      target: this.controls.target.clone(),
      zoom: this.orbit.zoom,
      azimuth: this.azimuth,
      polar: this.controls.getPolarAngle(),
    }
    this.controls.minZoom = Math.min(this.width, this.height) / 45
    this.controls.maxZoom = Math.max(this.width, this.height) * 1.2
    if (animate && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      to.azimuth =
        from.azimuth +
        MathUtils.euclideanModulo(to.azimuth - from.azimuth + Math.PI, Math.PI * 2) -
        Math.PI
      this.transition = { start: performance.now(), from, to }
    } else {
      this.transition = undefined
      this.apply(to)
    }
  }

  private apply(frame: Frame) {
    this.controls.target.copy(frame.target)
    this.orbit.position
      .setFromSpherical(new Spherical(42, frame.polar, frame.azimuth))
      .add(frame.target)
    this.orbit.zoom = frame.zoom
    this.orbit.updateProjectionMatrix()
    this.controls.update()
    // Measuring and picking may run before the next frame after a mode change.
    this.orbit.updateMatrixWorld()
    this.redraw()
  }

  tick(now: number) {
    if (!this.transition) return
    const { from, to, start } = this.transition
    const k = MathUtils.clamp((now - start) / 460, 0, 1)
    const f = k * k * (3 - 2 * k)
    this.apply({
      target: new Vector3().lerpVectors(from.target, to.target, f),
      azimuth: MathUtils.lerp(from.azimuth, to.azimuth, f),
      polar: MathUtils.lerp(from.polar, to.polar, f),
      zoom: MathUtils.lerp(from.zoom, to.zoom, f),
    })
    if (k >= 1) this.transition = undefined
  }

  zoomBy(factor: number) {
    this.transition = undefined
    this.orbit.zoom = MathUtils.clamp(
      this.zoom * factor,
      this.controls.minZoom,
      this.controls.maxZoom,
    )
    this.orbit.updateProjectionMatrix()
    this.redraw()
  }

  project(p: Point, y = 0) {
    const v = new Vector3(p.x / 1000, y, p.z / 1000).project(this.active)
    return { x: ((v.x + 1) * this.width) / 2, y: ((1 - v.y) * this.height) / 2 }
  }
}
