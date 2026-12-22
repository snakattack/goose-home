import { doorAngle, doorPose, doorThickness, jambWidth, wallPoint } from '../apartment/plan'
import type { Opening, Point, Wall } from '../apartment/types'
import { catalog } from '../furniture/catalog'
import type { FurnitureItem } from '../furniture/types'

/** Oriented footprint in plan coordinates (mm). Local X points along (cos, sin). */
export interface Block extends Point {
  halfWidth: number
  halfDepth: number
  cos: number
  sin: number
}

export function block(x: number, z: number, width: number, depth: number, rotation = 0): Block {
  const angle = (rotation * Math.PI) / 180
  return {
    x,
    z,
    halfWidth: width / 2,
    halfDepth: depth / 2,
    cos: Math.cos(angle),
    sin: Math.sin(angle),
  }
}

export function furnitureBlock(item: FurnitureItem): Block {
  const spec = catalog[item.kind]
  return block(item.x, item.z, item.width ?? spec.width, item.depth ?? spec.depth, item.rotation)
}

export function movableDoor(kind: string) {
  return kind === 'door' || kind === 'balcony'
}

// Keep the swept area at the same sampling density for wide-angle hinges.
export function swingSteps(opening: Opening, travel = 1) {
  return Math.max(1, Math.ceil((doorAngle(opening) * travel) / (Math.PI / 24)))
}

export function wallBlocks(wall: Wall): Block[] {
  const blocks: Block[] = []
  let start = wall.start
  function add(end: number) {
    if (end <= start) return
    const { x, z } = wallPoint(wall, (start + end) / 2)
    const length = end - start
    blocks.push(
      wall.axis === 'x' ? block(x, z, length, wall.thickness) : block(x, z, wall.thickness, length),
    )
  }

  // Windows and the apartment entrance are solid boundaries for walking.
  const openings = (wall.openings ?? [])
    .filter((o) => o.kind === 'passage' || movableDoor(o.kind))
    .sort((a, b) => a.start - b.start)
  for (const opening of openings) {
    const jamb = opening.kind === 'passage' ? 0 : jambWidth
    add(opening.start + jamb)
    start = opening.end - jamb
  }
  add(wall.end)
  return blocks
}

export function doorBlock(wall: Wall, opening: Opening, ratio: number): Block {
  const { hinge, tip } = doorPose(wall, opening, ratio)
  const dx = tip.x - hinge.x
  const dz = tip.z - hinge.z
  const length = Math.hypot(dx, dz)
  return {
    x: (hinge.x + tip.x) / 2,
    z: (hinge.z + tip.z) / 2,
    halfWidth: length / 2,
    halfDepth: doorThickness / 2,
    cos: dx / length,
    sin: dz / length,
  }
}

/** Separating axis test. Touching and penetration up to tolerance mm are allowed. */
export function overlaps(a: Block, b: Block, tolerance = 0): boolean {
  const dx = b.x - a.x
  const dz = b.z - a.z
  const cos = Math.abs(a.cos * b.cos + a.sin * b.sin)
  const sin = Math.abs(a.cos * b.sin - a.sin * b.cos)
  const margin = tolerance + 1e-6
  function intersects(u: Block, v: Block) {
    return (
      Math.abs(dx * u.cos + dz * u.sin) + margin <
        u.halfWidth + v.halfWidth * cos + v.halfDepth * sin &&
      Math.abs(dz * u.cos - dx * u.sin) + margin <
        u.halfDepth + v.halfDepth * cos + v.halfWidth * sin
    )
  }
  return intersects(a, b) && intersects(b, a)
}
