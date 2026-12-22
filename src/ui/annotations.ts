import { roomAt, rooms, walls, wallPoint } from '../apartment/plan'
import type { Point, Room, Wall } from '../apartment/types'
import type { World } from '../scene/world'
import { wallBlocks } from '../walk/blocks'
import { el } from './shell'

export const metres = (v: number) => (v / 1000).toFixed(2).replace('.', ',') + ' м'
export const area = (room: Room) => room.area.toFixed(2).replace('.', ',') + ' м²'
export const clampPoint = (p: Point) => ({
  x: Math.round(p.x / 10) * 10,
  z: Math.round(p.z / 10) * 10,
})

// Projected text bounds, measured from the centre to each edge in CSS pixels.
type TextBox = { x: number; y: number; halfWidth: number; halfHeight: number }

export function drawMap(plan: Wall[]) {
  const rects = rooms
    .map(
      (room) =>
        `<g id="mini-${room.id}">${room.rects
          .map(([l, t, r, b]) => `<rect x="${l}" y="${t}" width="${r - l}" height="${b - t}"/>`)
          .join('')}</g>`,
    )
    .join('')
  const lines = plan
    .flatMap((wall) =>
      wallBlocks(wall).map(
        ({ x, z, halfWidth: w, halfDepth: h }) =>
          `<rect x="${x - w}" y="${z - h}" width="${w * 2}" height="${h * 2}" stroke-width="85"/>`,
      ),
    )
    .join('')
  el('mini').innerHTML = `<g fill="#edece7">${rects}</g>
  <g fill="#545956" stroke="#545956">${lines}</g>
  <g id="position"><path d="M0 -1140 760 620 0 300 -760 620Z" fill="#0b755d" stroke="#fff" stroke-width="170" stroke-linejoin="round"/></g>`
}

export class Annotations {
  names = false
  areas = true
  measuring = false
  points: Point[] = []
  cursor?: Point
  selected?: Room
  private labels = new Map<Room, HTMLButtonElement>()
  private world: World

  constructor(world: World, select: (room: Room) => void) {
    this.world = world
    for (const room of rooms) {
      const label = document.createElement('button')
      label.className = 'label'
      label.innerHTML = `<span>${room.name}</span><small>${area(room)}</small>`
      label.addEventListener('click', () => select(room))
      this.labels.set(room, label)
      el('labels').append(label)
    }
    drawMap(walls)
  }

  private dimensions(occupied: TextBox[]) {
    const camera = this.world.cameras
    const offset = innerWidth < 760 || innerHeight <= 580 ? 18 : 29
    function reserve(x: number, y: number, horizontal: boolean) {
      occupied.push({ x, y, halfWidth: horizontal ? 19 : 9, halfHeight: horizontal ? 9 : 19 })
    }
    const line = (axis: 'x' | 'z', at: number, from: number, to: number, side: number) => {
      const horizontal = axis === 'x'
      const a = camera.project(horizontal ? { x: from, z: at } : { x: at, z: from })
      const b = camera.project(horizontal ? { x: to, z: at } : { x: at, z: to })
      const len = Math.hypot(b.x - a.x, b.y - a.y)
      const y = side * offset
      if (len > 40)
        reserve(
          (a.x + b.x) / 2 - (horizontal ? 0 : y),
          (a.y + b.y) / 2 + (horizontal ? y : 0),
          horizontal,
        )
      return `<g class="dim" transform="translate(${a.x},${a.y}) rotate(${horizontal ? 0 : 90})">
        <path d="M0 0V${y + 4 * side} M${len} 0V${y + 4 * side} M0 ${y}H${len} M-3 ${y + 3}l6 -6M${len - 3} ${y + 3}l6 -6"/>
        ${len > 40 ? `<text x="${len / 2}" y="${y}" transform="rotate(${horizontal ? 0 : 180},${len / 2},${y})">${to - from}</text>` : ''}
      </g>`
    }
    const chains: [string, number][] = [
      ['north', -1],
      ['west', -1],
      ['south', 1],
      ['entry-end', 1],
      ['balcony-end', 1],
      ['bedroom-side', 1],
    ]
    const marks: string[] = []
    const walls = this.world.activeWalls
    for (const [id, side] of chains) {
      const edge = walls.find((w) => w.id === id)!
      const offset = (side * edge.thickness) / 2
      const inner = edge.at - offset
      // Measure successive clear spans along the facade. Deleted partitions merge
      // adjacent spans, and a new wall reaching the facade adds a dimension.
      const dividers = walls
        .filter((w) => w.axis !== edge.axis && w.start <= inner && w.end >= inner)
        .sort((a, b) => a.at - b.at)
      let from = edge.start
      const add = (to: number) => {
        if (to > from)
          marks.push(line(edge.axis, edge.at + offset, from, to, edge.axis === 'x' ? side : -side))
      }
      for (const w of dividers) {
        if (w.at - w.thickness / 2 >= edge.end) break
        add(w.at - w.thickness / 2)
        from = Math.max(from, w.at + w.thickness / 2)
      }
      add(edge.end)
    }
    for (const w of walls)
      for (const opening of w.openings ?? []) {
        const width = opening.end - opening.start
        if (width * camera.zoom < 39000) continue
        const p = camera.project(wallPoint(w, (opening.start + opening.end) / 2))
        reserve(p.x, p.y, w.axis === 'x')
        marks.push(
          `<g class="dim opening" transform="translate(${p.x},${p.y}) rotate(${w.axis === 'x' ? 0 : -90})"><text>${width}</text></g>`,
        )
      }
    return marks.join('')
  }

  private measurement() {
    if (!this.points.length) return ''
    const a = this.points[0],
      b = this.points[1] ?? this.cursor
    const from = this.world.cameras.project(a)
    let result = `<circle class="endpoint" cx="${from.x}" cy="${from.y}" r="5"/>`
    if (!b) return result
    const to = this.world.cameras.project(b)
    const text = metres(Math.hypot(a.x - b.x, a.z - b.z))
    result += `<path class="length" d="M${from.x} ${from.y} L${to.x} ${to.y}"/>
      <circle class="endpoint" cx="${to.x}" cy="${to.y}" r="5"/>
      <g class="readout" transform="translate(${(from.x + to.x) / 2} ${(from.y + to.y) / 2 - 20})">
        <rect x="-40" y="-14" width="80" height="28" rx="9"/><text>${text}</text></g>`
    return result
  }

  draw() {
    const { cameras, mode, dimensions, editing } = this.world
    const plan = mode === 'plan'
    const occupied: TextBox[] = []
    const sizing = plan && dimensions && !editing
    const numbers = sizing ? this.dimensions(occupied) : ''
    el('compass').style.transform = `rotate(${cameras.azimuth}rad)`
    el('labels').hidden =
      editing || !(this.names || this.areas) || this.measuring || mode === 'walk' || !!this.selected
    if (!el('labels').hidden) {
      const labels = [...this.labels.entries()].sort(([a], [b]) => b.area - a.area)
      const halfHeight = this.names && this.areas ? 21 : 14
      const offsets = sizing
        ? [
            [0, 0],
            [10, 0],
            [-10, 0],
            [0, 45],
            [0, -45],
          ]
        : [[0, 0]]
      for (const [room, label] of labels) {
        const center = cameras.project(room.label, plan ? 0 : 0.68)
        const halfWidth = this.names ? room.name.length * 3.5 + 12 : 38
        // Keep the dimension chain readable. In small rooms, move the badge
        // along the plan only if the new centre is still inside the room.
        const offset = offsets.find(([dx, dy]) => {
          const mm = 1000 / cameras.zoom
          if ((dx || dy) && roomAt(room.label.x + dx * mm, room.label.z + dy * mm) !== room)
            return false
          const x = center.x + dx,
            y = center.y + dy
          return (
            y >= 70 &&
            y <= innerHeight - 66 &&
            x >= halfWidth &&
            x <= innerWidth - halfWidth &&
            !occupied.some(
              (p) =>
                Math.abs(x - p.x) < p.halfWidth + halfWidth + 3 &&
                Math.abs(y - p.y) < p.halfHeight + halfHeight + 3,
            )
          )
        })
        label.hidden = !offset
        if (!offset) continue
        const x = center.x + offset[0],
          y = center.y + offset[1]
        occupied.push({ x, y, halfWidth, halfHeight })
        label.querySelector('span')!.hidden = !this.names
        label.querySelector('small')!.hidden = !this.areas
        label.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-50%)`
      }
    }
    if (mode === 'walk') {
      const pos = cameras.eye.position
      const x = pos.x * 1000,
        z = pos.z * 1000
      const room = roomAt(x, z)
      el('position').setAttribute(
        'transform',
        `translate(${x},${z}) rotate(${(-cameras.eye.rotation.y * 180) / Math.PI})`,
      )
      for (const r of rooms)
        el('mini-' + r.id).setAttribute('fill', r === room ? '#a4d4bf' : '#edece7')
      el('map').querySelector('span')!.textContent = room?.name ?? 'Квартира'
    }
    if (!editing) el('marks').innerHTML = numbers + this.measurement()
  }
}
