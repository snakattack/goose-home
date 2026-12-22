import { describe, expect, it } from 'vitest'
import { strip } from './parts'
import { doorPose, jambWidth, planBounds, roomAt, rooms, walls } from './plan'

describe('apartment drawing', () => {
  it('keeps the advertised areas separate from the dimension chains', () => {
    const total = rooms.reduce((sum, room) => sum + room.area, 0)
    expect(total).toBeCloseTo(84.34)
    expect(total - rooms.find((r) => r.id === 'balcony')!.area).toBeCloseTo(80.97)
    for (const room of rooms) {
      expect(roomAt(room.label.x, room.label.z)).toBe(room)
      expect(roomAt(room.spawn.x, room.spawn.z)).toBe(room)
    }
    expect(roomAt(9000, 5500)).toBeUndefined()
    expect(roomAt(5300, 9000)?.id).toBe('bath')
    expect(roomAt(12600, 1700)?.id).toBe('balcony')
  })

  it('tiles the slab with non-overlapping room and wall footprints', () => {
    const footprints = [...rooms.flatMap((r) => r.rects), ...walls.map((w) => strip(w))]
    const [left, top, right, bottom] = planBounds
    for (const [i, [l, t, r, b]] of footprints.entries()) {
      expect(l >= left && t >= top && r <= right && b <= bottom && r > l && b > t).toBe(true)
      for (const [x, z, right, bottom] of footprints.slice(i + 1)) {
        expect(l < right && r > x && t < bottom && b > z).toBe(false)
      }
    }
  })

  it('keeps openings ordered inside each wall and all door IDs unique', () => {
    const ids = new Set<string>()
    for (const wall of walls) {
      let cursor = wall.start
      for (const opening of wall.openings ?? []) {
        expect(ids.has(opening.id)).toBe(false)
        ids.add(opening.id)
        expect(opening.start).toBeGreaterThanOrEqual(cursor)
        expect(opening.end).toBeGreaterThan(opening.start)
        expect(opening.end).toBeLessThanOrEqual(wall.end)
        cursor = opening.end
        if (!opening.hinge) continue
        const width = opening.end - opening.start - 2 * jambWidth
        const { hinge } = doorPose(wall, opening, 0)
        for (const fraction of [0, 0.5, 1]) {
          const pose = doorPose(wall, opening, fraction)
          expect(pose.hinge).toEqual(hinge)
          expect(Math.hypot(pose.tip.x - hinge.x, pose.tip.z - hinge.z)).toBeCloseTo(width)
        }
      }
    }
  })
})
