import { jambWidth, wallPoint } from '../apartment/plan'
import type { Point, Wall } from '../apartment/types'
import { block, movableDoor, overlaps, wallBlocks, type Block } from './blocks'

const reach = 1900
// Keep the laundry door out of the aiming cone when looking straight down the hall.
const minFacing = Math.cos((25 * Math.PI) / 180)

/** Aim at the doorway, so the interaction remains available with the leaf open. */
export function nearbyDoor(walls: Wall[], eye: Point, direction: Point): string | undefined {
  let nearest: string | undefined
  let distance = reach
  let solids: Block[] | undefined
  for (const wall of walls) {
    const normal = wall.axis === 'x' ? 'z' : 'x'
    const across = eye[normal] - wall.at
    // For thick walls measure to the visible face of the opening.
    const offset =
      Math.abs(across) > wall.thickness / 2 ? (Math.sign(across) * wall.thickness) / 2 : 0
    for (const opening of wall.openings ?? []) {
      if (!movableDoor(opening.kind)) continue
      // Close to the door, the centre can be outside the field of view even
      // when the player looks straight through the unobstructed opening.
      const t = direction[normal] ? (offset - across) / direction[normal] : 0
      const aim = eye[wall.axis] + direction[wall.axis] * t
      const through = t > 0 && aim > opening.start + jambWidth && aim < opening.end - jambWidth
      const target = wallPoint(wall, through ? aim : (opening.start + opening.end) / 2, offset)
      const dx = target.x - eye.x
      const dz = target.z - eye.z
      const length = Math.hypot(dx, dz)
      if (!length || length > distance || dx * direction.x + dz * direction.z < minFacing * length)
        continue

      // Test the sight line against the same wall segments as the walker,
      // including jambs but excluding gaps and any removed partitions.
      const sight = block(
        eye.x + dx / 2,
        eye.z + dz / 2,
        length,
        1,
        (Math.atan2(dz, dx) * 180) / Math.PI,
      )
      solids ??= walls.flatMap(wallBlocks)
      if (solids.some((solid) => overlaps(sight, solid))) continue
      nearest = opening.id
      distance = length
    }
  }
  return nearest
}
