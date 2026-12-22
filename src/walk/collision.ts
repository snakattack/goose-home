import { rooms } from '../apartment/plan'
import type { Opening, Point, Room, Wall } from '../apartment/types'
import { catalog } from '../furniture/catalog'
import type { FurnitureItem, FurnitureSpec } from '../furniture/types'
import {
  doorBlock,
  furnitureBlock,
  movableDoor,
  swingSteps,
  wallBlocks,
  type Block,
} from './blocks'

const radius = 200 // body radius in mm

// In local coordinates, the nearest point on a rectangle also gives the
// direction to slide the walker out along, including at rounded corners.
function collision(p: Point, b: Block, resolve = false): boolean {
  const dx = p.x - b.x
  const dz = p.z - b.z
  const x = dx * b.cos + dz * b.sin
  const z = dz * b.cos - dx * b.sin
  const nx = x - Math.max(-b.halfWidth, Math.min(x, b.halfWidth))
  const nz = z - Math.max(-b.halfDepth, Math.min(z, b.halfDepth))
  const squared = nx * nx + nz * nz
  if (squared >= radius * radius - 1e-6) return false
  if (resolve && squared > 0) {
    const amount = radius / Math.sqrt(squared) - 1
    p.x += (nx * b.cos - nz * b.sin) * amount
    p.z += (nx * b.sin + nz * b.cos) * amount
  }
  return true
}

export class CollisionMap {
  private readonly blocks: Block[]
  private readonly leaves: { wall: Wall; opening: Opening; index: number; ratio: number }[] = []

  constructor(
    walls: Wall[],
    furniture: FurnitureItem[],
    private readonly doors: Map<string, number>,
  ) {
    this.blocks = walls.flatMap(wallBlocks)
    for (const item of furniture) {
      const spec: FurnitureSpec = catalog[item.kind]
      if (!spec.passable) this.blocks.push(furnitureBlock(item))
    }
    for (const wall of walls) {
      for (const opening of wall.openings ?? []) {
        if (!movableDoor(opening.kind)) continue
        const ratio = doors.get(opening.id) ?? 1
        const index = this.blocks.length
        this.blocks.push(doorBlock(wall, opening, ratio))
        this.leaves.push({ wall, opening, index, ratio })
      }
    }
  }

  private updateDoors() {
    for (const leaf of this.leaves) {
      const ratio = this.doors.get(leaf.opening.id) ?? 1
      if (ratio === leaf.ratio) continue
      this.blocks[leaf.index] = doorBlock(leaf.wall, leaf.opening, ratio)
      leaf.ratio = ratio
    }
  }

  canSwing(p: Point, wall: Wall, opening: Opening, next: number): boolean {
    if (!movableDoor(opening.kind)) return false
    const current = this.doors.get(opening.id) ?? 1
    // Sample the swept sector too, in case the animation skips a few frames.
    const steps = swingSteps(opening, Math.abs(next - current))
    for (let i = 1; i <= steps; i++) {
      const ratio = current + ((next - current) * i) / steps
      if (collision(p, doorBlock(wall, opening, ratio))) return false
    }
    return true
  }

  canStand(p: Point): boolean {
    this.updateDoors()
    return !this.blocks.some((b) => collision(p, b))
  }

  move(p: Point, dx: number, dz: number): boolean {
    this.updateDoors()
    const steps = Math.ceil(Math.hypot(dx, dz) / (radius / 3))
    const startX = p.x
    const startZ = p.z
    for (let i = 0; i < steps; i++) {
      const next = { x: p.x + dx / steps, z: p.z + dz / steps }
      for (let pass = 0; pass < 3; pass++) {
        let blocked = false
        for (const b of this.blocks) {
          if (collision(next, b, true)) blocked = true
        }
        if (!blocked) break
      }
      if (!this.canStand(next)) break
      p.x = next.x
      p.z = next.z
    }
    return p.x !== startX || p.z !== startZ
  }

  spawn(requested: Room): Point | undefined {
    const entry = rooms.find((room) => room.id === 'entry')!
    for (const room of new Set([requested, entry, ...rooms])) {
      if (this.canStand(room.spawn)) return { ...room.spawn }
      // A moved item may now cover the chosen start. Prefer the nearest
      // alternative in that room, even if another room would be closer.
      let best: Point | undefined
      let distance = Infinity
      const spacing = 60
      for (const [left, top, right, bottom] of room.rects) {
        for (let x = left + spacing / 2; x < right; x += spacing) {
          for (let z = top + spacing / 2; z < bottom; z += spacing) {
            const d = (x - room.spawn.x) ** 2 + (z - room.spawn.z) ** 2
            if (d < distance && this.canStand({ x, z })) {
              best = { x, z }
              distance = d
            }
          }
        }
      }
      if (best) return best
    }
  }
}
