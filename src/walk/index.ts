import type { PerspectiveCamera } from 'three'
import { heights, type Opening, type Point, type Room, type Wall } from '../apartment/types'
import type { FurnitureItem } from '../furniture/types'
import { CollisionMap } from './collision'

const walkSpeed = 2050 // mm/s
const moveCodes = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowLeft',
  'ArrowDown',
  'ArrowRight',
])

export class Walk {
  private world?: CollisionMap
  private controls?: AbortController
  private position: Point = { x: 0, z: 0 }
  private readonly keys = new Set<string>()
  private readonly joystick = { x: 0, z: 0 }
  private yaw = 0
  private pitch = 0
  private dirty = false

  constructor(
    private readonly camera: PerspectiveCamera,
    private readonly canvas: HTMLCanvasElement,
    private readonly stick: HTMLElement,
  ) {}

  enter(
    room: Room,
    walls: Wall[],
    furniture: FurnitureItem[],
    doors: Map<string, number>,
  ): boolean {
    const world = new CollisionMap(walls, furniture, doors)
    const spawn = world.spawn(room)
    if (!spawn) return false
    this.leave()
    this.world = world
    this.position = spawn
    this.yaw = (room.yaw * Math.PI) / 180
    this.pitch = (-(room.lookDown ?? 0) * Math.PI) / 180
    this.updateCamera()
    this.dirty = true
    this.controls = new AbortController()
    this.bindControls(this.controls.signal)
    return true
  }

  leave(): void {
    this.controls?.abort()
    this.controls = undefined
    this.world = undefined
  }

  canSwing(wall: Wall, opening: Opening, nextRatio: number): boolean {
    return this.world?.canSwing(this.position, wall, opening, nextRatio) ?? true
  }

  private updateCamera() {
    const { x, z } = this.position
    this.camera.position.set(x / 1000, heights.eye / 1000, z / 1000)
    this.camera.rotation.set(this.pitch, -this.yaw, 0, 'YXZ')
  }

  tick(dtSeconds: number): boolean {
    if (!this.world) return false
    const down = (letter: string, arrow: string) =>
      Number(this.keys.has(letter) || this.keys.has(arrow))
    const sideways = this.joystick.x + down('KeyD', 'ArrowRight') - down('KeyA', 'ArrowLeft')
    const back = this.joystick.z + down('KeyS', 'ArrowDown') - down('KeyW', 'ArrowUp')
    if (sideways || back) {
      const length = Math.max(1, Math.hypot(sideways, back))
      const step = (Math.min(dtSeconds, 0.15) * walkSpeed) / length
      const sin = Math.sin(this.yaw)
      const cos = Math.cos(this.yaw)
      const dx = step * (sideways * cos - back * sin)
      const dz = step * (sideways * sin + back * cos)
      if (this.world.move(this.position, dx, dz)) this.dirty = true
    }
    if (!this.dirty) return false
    this.updateCamera()
    this.dirty = false
    return true
  }

  private bindControls(signal: AbortSignal) {
    const { canvas, stick, joystick, keys } = this
    const options = { signal }
    const knob = stick.querySelector('div')!
    let drag: { id: number; x: number; y: number } | undefined
    let stickId: number | undefined

    function resetStick() {
      joystick.x = joystick.z = 0
      knob.style.transform = ''
      stickId = undefined
    }
    function reset() {
      drag = undefined
      keys.clear()
      resetStick()
    }
    signal.addEventListener('abort', reset, { once: true })
    window.addEventListener('blur', reset, options)
    document.addEventListener('visibilitychange', reset, options)
    window.addEventListener(
      'keydown',
      (e) => {
        if (!moveCodes.has(e.code) || e.ctrlKey || e.altKey || e.metaKey) return
        if (
          e.target instanceof Element &&
          e.target.closest('input, select, textarea, [contenteditable], dialog')
        )
          return
        e.preventDefault()
        keys.add(e.code)
      },
      options,
    )
    window.addEventListener('keyup', (e) => keys.delete(e.code), options)

    // Keep the look and joystick pointer IDs independent for two-thumb movement.
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (drag || e.button !== 0) return
        canvas.setPointerCapture(e.pointerId)
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
      },
      options,
    )
    canvas.addEventListener(
      'pointermove',
      (e) => {
        if (!drag || e.pointerId !== drag.id) return
        const sensitivity = e.pointerType === 'touch' ? 0.006 : 0.004
        this.yaw += (e.clientX - drag.x) * sensitivity
        this.pitch = Math.max(
          -1.43,
          Math.min(1.43, this.pitch - (e.clientY - drag.y) * sensitivity),
        )
        drag.x = e.clientX
        drag.y = e.clientY
        this.dirty = true
      },
      options,
    )

    function moveStick(e: PointerEvent) {
      if (e.pointerId !== stickId) return
      const rect = stick.getBoundingClientRect()
      const radius = Math.max(1, (rect.width - knob.offsetWidth) / 2)
      const dx = e.clientX - rect.left - rect.width / 2
      const dz = e.clientY - rect.top - rect.height / 2
      const scale = Math.max(radius, Math.hypot(dx, dz))
      joystick.x = dx / scale
      joystick.z = dz / scale
      knob.style.transform =
        'translate(' + joystick.x * radius + 'px, ' + joystick.z * radius + 'px)'
    }
    stick.addEventListener(
      'pointerdown',
      (e) => {
        if (stickId !== undefined || e.button !== 0) return
        e.preventDefault()
        stick.setPointerCapture(e.pointerId)
        stickId = e.pointerId
        moveStick(e)
      },
      options,
    )
    stick.addEventListener('pointermove', moveStick, options)
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      stick.addEventListener(
        event,
        (e) => {
          if (e.pointerId === stickId) resetStick()
        },
        options,
      )
      canvas.addEventListener(
        event,
        (e) => {
          if (e.pointerId === drag?.id) drag = undefined
        },
        options,
      )
    }
  }
}
