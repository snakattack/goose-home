import { roomAt, rooms, walls } from '../apartment/plan'
import type { Point, RoomId, Wall } from '../apartment/types'
import { catalog, initialFurniture } from '../furniture/catalog'
import type { FurnitureItem, FurnitureSpec } from '../furniture/types'
import { floorFinishes } from '../scene/materials'
import {
  block,
  doorBlock,
  furnitureBlock,
  movableDoor,
  overlaps,
  swingSteps,
  wallBlocks,
  type Block,
} from '../walk/blocks'
import { CollisionMap } from '../walk/collision'

export type Floor = keyof typeof floorFinishes
export interface Design {
  items: FurnitureItem[]
  wallColor: string
  floors: Partial<Record<RoomId, Floor>>
  removed: string[]
  partitions: Wall[]
}

export const original: Design = {
  items: initialFurniture,
  wallColor: '#fff9ee',
  floors: {},
  removed: [],
  partitions: [],
}

export function designWalls(design: Design): Wall[] {
  return [
    ...walls.filter((w) => !w.editable || !design.removed.includes(w.id)),
    ...design.partitions,
  ]
}

export function spec(item: FurnitureItem): FurnitureSpec {
  return catalog[item.kind]
}

// Unlike randomUUID, getRandomValues also works on a phone accessing a LAN URL over HTTP.
export function uniqueId(): string {
  return crypto.getRandomValues(new Uint32Array(2)).join('-')
}

const minLength = 250
const thickness = 100

export function partition(a: Point, b: Point): Wall {
  const axis = Math.abs(a.x - b.x) > Math.abs(a.z - b.z) ? 'x' : 'z'
  return {
    id: 'partition-' + uniqueId(),
    axis,
    at: axis === 'x' ? a.z : a.x,
    start: Math.min(a[axis], b[axis]),
    end: Math.max(a[axis], b[axis]),
    editable: true,
    thickness,
  }
}

function inside(design: Pick<Design, 'removed'>, p: Point) {
  if (roomAt(p.x, p.z)) return true
  // Only the footprints of removed partitions become extra usable floor.
  return walls.some((w) => {
    if (!w.editable || !design.removed.includes(w.id)) return false
    const along = p[w.axis]
    const across = w.axis === 'x' ? p.z : p.x
    return along >= w.start && along <= w.end && Math.abs(across - w.at) <= w.thickness / 2
  })
}

function obstacles(design: Design, item?: FurnitureItem) {
  const active = designWalls(design)
  const blocks = active.flatMap(wallBlocks)
  if (item && spec(item).passable) return blocks
  for (const other of design.items) {
    if (other.id !== item?.id && !spec(other).passable) blocks.push(furnitureBlock(other))
  }
  for (const wall of active) {
    for (const opening of wall.openings ?? []) {
      if (!movableDoor(opening.kind)) continue
      // Reserve the full sweep, independent of the current door animation.
      const steps = swingSteps(opening)
      for (let step = 0; step <= steps; step++) blocks.push(doorBlock(wall, opening, step / steps))
    }
  }
  return blocks
}

function fits(blocks: Block[], target: Block) {
  return !blocks.some((other) => overlaps(other, target, 1))
}

export function canPlace(design: Design, item: FurnitureItem) {
  return inside(design, item) && fits(obstacles(design, item), furnitureBlock(item))
}

export function canBuild(design: Design, wall: Wall) {
  if (wall.end - wall.start < minLength) return false
  const target = wallBlocks(wall)[0]
  return !!target && inside(design, target) && fits(obstacles(design), target)
}

// Preserve a walkable route from the entrance to each reachable room when
// suggesting positions. Manual editing can still change the circulation.
function routes(design: Design, step = 120): Block[] {
  interface Step extends Point {
    previous?: Step
  }
  const world = new CollisionMap(designWalls(design), design.items, new Map())
  const start = world.spawn(rooms.find((room) => room.id === 'entry')!)
  if (!start) return []
  const goals = new Set(rooms.map((room) => world.spawn(room) ?? room.spawn))
  const queue: Step[] = [start]
  const seen = new Set([start.x + ',' + start.z])
  const reserved = new Set<Step>()
  const directions = [
    [step, 0],
    [-step, 0],
    [0, step],
    [0, -step],
  ]
  for (const p of queue) {
    for (const goal of goals) {
      if ((goal.x - p.x) ** 2 + (goal.z - p.z) ** 2 > step ** 2) continue
      goals.delete(goal)
      for (let q: Step | undefined = p; q && !reserved.has(q); q = q.previous) reserved.add(q)
    }
    if (!goals.size) break
    for (const [dx, dz] of directions) {
      const x = p.x + dx
      const z = p.z + dz
      const key = x + ',' + z
      if (seen.has(key)) continue
      seen.add(key)
      if (world.canStand({ x, z })) queue.push({ x, z, previous: p })
    }
  }
  // After manual edits a clear aisle can run between two coarse grid lines.
  // Refine only when the quick search failed to reach a room.
  if (goals.size && step > 30) return routes(design, 30)
  return [...reserved].map((p) => block(p.x, p.z, 440, 440))
}

export function findPlacement(design: Design, item: FurnitureItem, near: Point) {
  // Scan only the requested room, reusing obstacles across candidate placements.
  const targetRoom = roomAt(near.x, near.z)
  const blocks = obstacles(design, item)
  let avoid: Block[] | undefined = spec(item).passable ? [] : undefined
  let best: FurnitureItem | undefined
  let bestScore = Infinity
  for (const rotation of [item.rotation, item.rotation + 90]) {
    const target = furnitureBlock({ ...item, rotation })
    function consider(x: number, z: number) {
      const distance = (x - near.x) ** 2 + (z - near.z) ** 2
      if (distance >= bestScore) return
      target.x = x
      target.z = z
      if (!fits(blocks, target)) return
      avoid ??= routes(design)
      if (!fits(avoid, target)) return
      bestScore = distance
      best = { ...item, x, z, rotation }
    }
    if (inside(design, near)) consider(near.x, near.z)
    if (bestScore === 0) return best
    const xExtent =
      Math.abs(target.cos) * target.halfWidth + Math.abs(target.sin) * target.halfDepth
    const zExtent =
      Math.abs(target.sin) * target.halfWidth + Math.abs(target.cos) * target.halfDepth
    for (const [l, t, r, b] of targetRoom?.rects ?? []) {
      // Try exact wall alignments too. A fitted kitchen can leave less than
      // one grid step of tolerance in the whole room.
      const xs = grid(l, r, xExtent)
      const zs = grid(t, b, zExtent)
      for (const x of xs) for (const z of zs) consider(x, z)
    }
  }
  return best
}

function grid(min: number, max: number, extent: number) {
  const values: number[] = []
  if (2 * extent <= max - min) values.push(min + extent, max - extent)
  for (let n = min + 50; n < max; n += 100) values.push(n)
  return values
}

// Local storage is user-controlled. Rehydrate only known shapes and editable walls.
const hex = /^#[0-9a-f]{6}$/i
function record(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}
function between(v: unknown, min: number, max: number) {
  return typeof v === 'number' && v >= min && v <= max
}
function validItem(value: unknown): value is FurnitureItem {
  return (
    record(value) &&
    typeof value.id === 'string' &&
    value.id.trim().length > 0 &&
    typeof value.kind === 'string' &&
    Object.hasOwn(catalog, value.kind) &&
    Number.isFinite(value.x) &&
    Number.isFinite(value.z) &&
    Number.isFinite(value.rotation) &&
    (value.width === undefined || between(value.width, 10, 14000)) &&
    (value.depth === undefined || between(value.depth, 10, 14000)) &&
    (value.color === undefined || (typeof value.color === 'string' && hex.test(value.color)))
  )
}
function validPartition(value: unknown): value is Wall {
  return (
    record(value) &&
    typeof value.id === 'string' &&
    value.id.startsWith('partition-') &&
    (value.axis === 'x' || value.axis === 'z') &&
    between(value.at, 0, 13200) &&
    typeof value.start === 'number' &&
    between(value.start, 0, 13200) &&
    between(value.end, value.start + minLength, 13200) &&
    value.thickness === thickness &&
    value.editable === true &&
    value.openings === undefined &&
    (value.exterior === undefined || value.exterior === false)
  )
}
export function isDesign(value: unknown): value is Design {
  if (
    !record(value) ||
    !Array.isArray(value.items) ||
    !value.items.every(validItem) ||
    typeof value.wallColor !== 'string' ||
    !hex.test(value.wallColor) ||
    !record(value.floors) ||
    !Object.entries(value.floors).every(
      ([key, v]) =>
        rooms.some((r) => r.id === key) && typeof v === 'string' && Object.hasOwn(floorFinishes, v),
    ) ||
    !Array.isArray(value.removed) ||
    !value.removed.every((id) => walls.some((w) => w.editable && w.id === id)) ||
    !Array.isArray(value.partitions) ||
    !value.partitions.every(validPartition)
  )
    return false
  const ids = [...value.items, ...value.partitions].map((v) => v.id)
  const floor = { removed: value.removed }
  return (
    new Set(ids).size === ids.length &&
    value.items.every((item) => inside(floor, item)) &&
    value.partitions.every((wall) => inside(floor, wallBlocks(wall)[0]))
  )
}
