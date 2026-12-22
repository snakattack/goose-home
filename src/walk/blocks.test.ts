import { describe, expect, it } from 'vitest'
import { jambWidth, walls } from '../apartment/plan'
import { block, furnitureBlock, overlaps, wallBlocks } from './blocks'

describe('oriented footprints', () => {
  it('allows touching faces and the specified tolerance, even at a quarter turn', () => {
    const shelf = block(0, 0, 600, 1200, 90)
    expect(overlaps(shelf, block(800, 0, 400, 400))).toBe(false)
    expect(overlaps(shelf, block(797, 0, 400, 400))).toBe(true)
    expect(overlaps(shelf, block(797, 0, 400, 400), 3)).toBe(false)
  })

  it('rejects a corner outside a rotated item, regardless of argument order', () => {
    const chair = block(0, 0, 400, 400, 45)
    const corner = block(205, 205, 80, 80)
    expect(overlaps(chair, corner)).toBe(false)
    expect(overlaps(corner, chair)).toBe(false)
    expect(overlaps(chair, block(165, 165, 80, 80))).toBe(true)
  })

  it('uses the actual edited dimensions', () => {
    const item = furnitureBlock({
      id: 'desk',
      kind: 'desk',
      x: 1300,
      z: 670,
      width: 910,
      depth: 530,
      rotation: -27,
    })
    expect(item).toEqual(block(1300, 670, 910, 530, -27))
  })

  it('subtracts openings, preserving the jamb and the complete window boundary', () => {
    const north = walls.find((w) => w.id === 'living-north')!
    const side = walls.find((w) => w.id === 'boy-door')!
    const west = walls.find((w) => w.id === 'west')!
    expect(wallBlocks(north)).toHaveLength(2)
    expect(wallBlocks(west)).toHaveLength(1)
    const [left, right] = wallBlocks(side)
    const opening = side.openings![0]
    expect(left.z + left.halfDepth).toBe(opening.start + jambWidth)
    expect(right.z - right.halfDepth).toBe(opening.end - jambWidth)
  })
})
