import { Color, Group, type BoxGeometry, type Material } from 'three'
import type { Finish, Materials } from '../scene/materials'
import { addDoor } from './doors'
import { ceilingSpots } from './fixtures'
import { Parts, onFace, palette, strip, trimJoints } from './parts'
import { roomAt, rooms, wallPoint, walls as originalWalls } from './plan'
import { heights, type Opening, type Rect, type RoomId, type Wall } from './types'
import { addWindow, windowExtent } from './windows'

interface Options {
  mode: 'plan' | 'cut' | 'walk'
  cutHeight: number
  wallColor: string
  floors: Partial<Record<RoomId, Finish>>
  previewFinishes?: boolean
}

export function defaultFloor(id: RoomId): Finish {
  return ['bath', 'shower', 'laundry', 'balcony'].includes(id) ? 'tile' : 'floor'
}

function slabs(parts: Parts, materials: Materials, options: Options) {
  const plan = options.mode === 'plan'
  const decks: BoxGeometry[] = []
  const edge = materials.solid('#b7ac9d')
  const ceiling = materials.finish('plaster')
  function slab(rect: Rect, id: RoomId) {
    const name = options.floors[id] ?? defaultFloor(id)
    const paper = name === 'tile' || name === 'stone' ? palette.ceramic : palette.paper
    if (!plan) parts.box(edge, rect, -140, -14)
    const surface = plan && !options.previewFinishes ? paper : materials.finish(name)
    const floor = parts.box(surface, rect, -14, 0, name === 'floor' ? 3000 : 1000)
    if (options.mode === 'walk') {
      const roof = parts.box(ceiling, rect, heights.ceiling, heights.ceiling + 120)
      if (floor && roof) decks.push(floor, roof)
    }
  }

  for (const room of rooms) {
    for (const rect of room.rects) slab(rect, room.id)
  }
  // Always fill the original wall footprints. Moving or hiding a partition
  // must not leave holes in the finished floor or in the ceiling.
  for (const wall of originalWalls) {
    const adjacent = [-1, 1].map((sign) => {
      const p = wallPoint(wall, (wall.start + wall.end) / 2, sign * (wall.thickness / 2 + 1))
      return roomAt(p.x, p.z)
    })
    const room = adjacent.find((r) => r && defaultFloor(r.id) === 'floor') ?? adjacent.find(Boolean)
    slab(strip(wall), room?.id ?? 'living')
  }
  if (decks.length) trimJoints(decks)
}

function ceilingLights(parts: Parts, materials: Materials) {
  const ring = materials.solid('#625c54', 0.36, 0.23)
  const ceiling = heights.ceiling
  for (const [x, z] of ceilingSpots) {
    parts.cylinder(ring, 'y', 48, 10, x, ceiling - 5, z)
    parts.cylinder(palette.lamp, 'y', 36, 4, x, ceiling - 11, z)
  }
  parts.box(ring, [4720, 3880, 4780, 6090], ceiling - 19, ceiling)
  parts.box(palette.lamp, [4738, 3900, 4762, 6070], ceiling - 21, ceiling - 19)
}

function trim(
  parts: Parts,
  materials: Materials,
  wall: Wall,
  start: number,
  end: number,
  low: number,
  top: number,
  walk: boolean,
) {
  const base = materials.solid('#e2dbcf')
  const reveal = materials.solid('#817768')
  for (const side of [-1, 1]) {
    const face = (side * wall.thickness) / 2
    const p = wallPoint(wall, (start + end) / 2, face + side * 5)
    if (wall.exterior && !roomAt(p.x, p.z)) continue
    const edge = (depth: number) => onFace(wall, start, end, side, 0, depth)
    if (!low) {
      parts.box(reveal, edge(9), 0, Math.min(6, top))
      parts.box(base, edge(13), 6, Math.min(68, top))
    }
    if (walk && top === heights.ceiling)
      parts.box(reveal, edge(8), heights.ceiling - 12, heights.ceiling)
  }
}

const wetAreas = rooms
  .filter(({ id }) => id === 'shower' || id === 'bath' || id === 'laundry')
  .flatMap(({ rects }) => rects)

function wallStone(materials: Materials, paint: string) {
  // Neutralise the travertine's yellow cast before adding a hint of the room
  // colour. The group owns this variant. Textures stay in the shared cache.
  const stone = materials.finish('stone').clone()
  stone.userData.shared = false
  stone.color.setRGB(1.59, 2.05, 2.89).multiply(new Color().lerp(new Color(paint), 0.3))
  stone.roughness = 0.53
  return stone
}

// A long structural wall can back several rooms. Restrict the cladding to
// the intersection of a single solid wall section and the wet room's footprint.
function cladding(
  parts: Parts,
  finish: Material,
  wall: Wall,
  start: number,
  end: number,
  low: number,
  high: number,
) {
  for (const [l, t, r, b] of wetAreas) {
    const horizontal = wall.axis === 'x'
    const a = Math.max(start, horizontal ? l : t)
    const z = Math.min(end, horizontal ? r : b)
    if (z <= a) continue
    for (const side of [-1, 1]) {
      const face = wall.at + side * (wall.thickness / 2 + 1)
      if (face < (horizontal ? t : l) || face > (horizontal ? b : r)) continue
      parts.box(finish, onFace(wall, a, z, side, 0, 5), low, high, 1960)
    }
  }
}

// Wall-relative placements disappear with their supporting partitions.
type Plate = [side: -1 | 1, along: number, height: number, type: 'switch' | 'socket']
const fittings: Record<string, Plate[]> = {
  north: [
    [1, 555, 625, 'socket'],
    [1, 8690, 625, 'socket'],
    [1, 11300, 625, 'socket'],
  ],
  south: [[-1, 2690, 290, 'socket']],
  entrance: [[-1, 7690, 980, 'switch']],
  'living-south': [
    [1, 5000, 980, 'switch'],
    [1, 5560, 290, 'socket'],
    [-1, 3100, 290, 'socket'],
  ],
  'living-north': [
    [-1, 1240, 900, 'socket'],
    [1, 5090, 980, 'switch'],
  ],
  'bedroom-side': [[-1, 8540, 980, 'switch']],
  'girl-door': [[-1, 8320, 980, 'switch']],
  'boy-door': [[-1, 1675, 980, 'switch']],
  'bath-door': [[-1, 5360, 980, 'switch']],
  'laundry-door': [[1, 4700, 980, 'switch']],
  'shower-door': [[1, 7210, 980, 'switch']],
}

function faceplates(parts: Parts, materials: Materials, wall: Wall) {
  const enamel = materials.solid('#f1ece3')
  const outline = materials.solid('#817768')
  const graphite = materials.solid('#443d37', 0.36, 0.55)
  for (const [side, along, y, kind] of fittings[wall.id] ?? []) {
    const half = kind === 'switch' ? 42 : 78
    const plate = (x: number, w: number, near: number, far: number) =>
      onFace(wall, along + x - w, along + x + w, side, near, far)
    parts.box(outline, plate(0, half, 0, 4), y - 42, y + 42)
    parts.box(enamel, plate(0, half - 1, 3, 9), y - 41, y + 41, 1000, 2)
    if (kind === 'switch') {
      parts.box(outline, plate(0, 31, 9, 10), y - 31, y + 31)
      for (const x of [-15, 15]) {
        parts.box(enamel, plate(x, 14, 10, 13), y - 29, y + 29, 1000, 1)
      }
    } else {
      const axis = wall.axis === 'x' ? 'z' : 'x'
      const disc = (mat: Material, offset: number, radius: number, depth: number) => {
        const p = wallPoint(wall, along + offset, side * (wall.thickness / 2 + depth))
        parts.cylinder(mat, axis, radius, 1, p.x, y, p.z)
      }
      for (const x of [-36, 36]) {
        disc(outline, x, 22, 9.5)
        disc(enamel, x, 19, 10.5)
        for (const dx of [-9.5, 9.5]) disc(graphite, x + dx, 2.6, 11.5)
      }
    }
  }
}

function aperture(opening: Opening) {
  if (opening.kind === 'window') return windowExtent(opening)
  return { sill: 0, head: opening.kind === 'passage' ? 2380 : heights.door }
}

export function buildApartment(walls: Wall[], materials: Materials, options: Options) {
  const group = new Group()
  const parts = new Parts()
  const panels: BoxGeometry[] = []
  const partitions = new Map<string, Parts>()
  const doors = new Map<string, (ratio: number) => void>()
  const plan = options.mode === 'plan'
  const walk = options.mode === 'walk'
  const height = plan ? 1200 : walk ? heights.ceiling : Math.min(heights.ceiling, options.cutHeight)
  const plaster = materials.finish('plaster', options.wallColor)
  const stone = walk && wallStone(materials, options.wallColor)
  const cap = plan ? palette.wall : materials.solid('#514b45', 0.86)
  slabs(parts, materials, options)
  if (walk) ceilingLights(parts, materials)

  for (const wall of walls) {
    const structure = wall.editable ? new Parts() : parts
    if (walk) faceplates(parts, materials, wall)
    // Build a closed section at the cut height, including over lintels and
    // below sills. A clipping plane alone would expose the hollow wall mesh.
    function segment(start: number, end: number, low = 0, high = heights.ceiling) {
      if (end <= start || low >= height) return
      const rect = strip(wall, start, end)
      const top = Math.min(high, height)
      const sliced = !walk && height <= high
      const body = sliced ? Math.max(low, top - 9) : top
      if (!plan) {
        const panel = structure.box(plaster, rect, low, body)
        if (walk && panel) panels.push(panel)
        trim(parts, materials, wall, start, end, low, top, walk)
        if (stone) cladding(parts, stone, wall, start, end, low, top)
      }
      if (sliced) structure.box(cap, rect, body, top)
      if (sliced && plan && options.previewFinishes) {
        // A dark outline keeps pale walls legible when showing their paint.
        const [l, t, r, b] = rect
        structure.box(plaster, [l + 15, t + 15, r - 15, b - 15], top, top + 1)
      }
    }

    let cursor = wall.start
    for (const opening of wall.openings ?? []) {
      const { start, end, kind } = opening
      const { sill, head } = aperture(opening)
      segment(cursor, start)
      if (sill) segment(start, end, 0, sill)
      segment(start, end, head)
      if (kind === 'window') {
        addWindow(parts, materials, wall, opening, height, plan)
      } else if (kind !== 'passage') {
        const setRatio = addDoor(group, parts, materials, wall, opening, height, plan)
        if (setRatio) doors.set(opening.id, setRatio)
      }
      cursor = end
    }
    segment(cursor, wall.end)
    if (wall.editable) partitions.set(wall.id, structure)
  }
  if (walk) trimJoints(panels)
  for (const [wallId, structure] of partitions) structure.flush(group, { wallId })
  parts.flush(group)
  return { group, setDoor: (id: string, ratio: number) => doors.get(id)?.(ratio) }
}
