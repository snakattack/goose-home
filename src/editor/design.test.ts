import { describe, expect, it } from 'vitest'
import type { FurnitureItem } from '../furniture/types'
import { CollisionMap } from '../walk/collision'
import {
  canBuild,
  canPlace,
  designWalls,
  findPlacement,
  isDesign,
  original,
  partition,
  uniqueId,
} from './design'

const empty = { ...original, items: [] }
const chair: FurnitureItem = { id: 'new', kind: 'armchair', x: 1400, z: 1500, rotation: 0 }

describe('editing furniture and partitions', () => {
  it('accepts the furnished plan without confusing an item with its previous position', () => {
    for (const item of original.items) expect(canPlace(original, item), item.id).toBe(true)
    expect(canPlace({ ...empty, items: [chair] }, { ...chair, id: 'another' })).toBe(false)
    expect(canPlace({ ...empty, items: [chair] }, { ...chair, id: 'rug', kind: 'rug' })).toBe(true)
  })

  it('uses actual dimensions and rotation for all seats', () => {
    const nearWall = { ...chair, x: 405 }
    expect(canPlace(empty, nearWall)).toBe(true)
    expect(canPlace(empty, { ...nearWall, kind: 'lounge' })).toBe(false)
    expect(canPlace(empty, { ...nearWall, kind: 'loveseat' })).toBe(false)
    const lounge: FurnitureItem = { ...chair, kind: 'lounge', z: 415 }
    expect(canPlace(empty, lounge)).toBe(false)
    expect(canPlace(empty, { ...lounge, rotation: 90 })).toBe(true)
    expect(canPlace(empty, { ...lounge, rotation: 90, width: 1200 })).toBe(false)
  })

  it('allows the former wall footprint without allowing the courtyard or exterior walls', () => {
    const position = { ...chair, z: 2860 }
    const opened = { ...empty, removed: ['living-north'] }
    expect(canPlace(empty, position)).toBe(false)
    expect(canPlace(opened, position)).toBe(true)
    expect(canPlace(opened, { ...chair, x: 7600, z: 4600 })).toBe(false)
    expect(canPlace(opened, { ...chair, x: 50 })).toBe(false)
    expect(designWalls({ ...empty, removed: ['north'] }).some((w) => w.id === 'north')).toBe(true)
  })

  it('prevents placing objects inside the sweep of a door until the partition is removed', () => {
    const item = { ...chair, x: 3200, z: 2200, width: 200, depth: 200 }
    expect(canPlace(empty, item)).toBe(false)
    expect(canPlace({ ...empty, removed: ['boy-door'] }, item)).toBe(true)
    const wall = partition({ x: 3000, z: 2200 }, { x: 3400, z: 2200 })
    expect(canBuild(empty, wall)).toBe(false)
  })

  it('adds an axis-aligned wall from either direction and keeps furniture clear of it', () => {
    const wall = partition({ x: 2200, z: 1500 }, { x: 700, z: 1590 })
    expect(wall).toMatchObject({ axis: 'x', at: 1500, start: 700, end: 2200, thickness: 100 })
    expect(canBuild(empty, wall)).toBe(true)
    expect(canBuild({ ...empty, items: [chair] }, wall)).toBe(false)
    const changed = { ...empty, partitions: [wall] }
    expect(canPlace(changed, chair)).toBe(false)
    expect(canBuild(changed, partition({ x: 1000, z: 1000 }, { x: 1000, z: 2020 }))).toBe(false)
    expect(canBuild(empty, partition({ x: 2000, z: 1000 }, { x: 2010, z: 1110 }))).toBe(false)
    expect(canBuild(empty, partition({ x: 9100, z: 5000 }, { x: 9100, z: 5550 }))).toBe(false)
  })
})

describe('automatic suggestions', () => {
  it('keeps the corridor clear when a narrow turn in the entry hides the route on a coarse grid', () => {
    const wall = partition({ x: 3950, z: 7340 }, { x: 4330, z: 7340 })
    expect(canBuild(original, wall)).toBe(true)
    const changed = { ...original, partitions: [wall] }
    // The chair fits the floor area but would cut off the six rooms beyond.
    expect(canPlace(changed, { ...chair, x: 4340, z: 2720 })).toBe(true)
    expect(findPlacement(changed, chair, { x: 4810, z: 2240 })).toBeUndefined()
  })

  it('does not place an oversized item in a different room', () => {
    const bed = { ...chair, kind: 'bedDouble' as const }
    expect(findPlacement(original, bed, { x: 5135, z: 835 })).toBeUndefined()
    expect(findPlacement(empty, bed, { x: 3120, z: 4970 })).toBeDefined()
  })

  it.each(['chair', 'lounge', 'armchair'] as const)(
    'places a %s without blocking the kitchen aisle',
    (kind) => {
      const item = findPlacement(original, { ...chair, kind }, { x: 4360, z: 5020 })!
      expect(canPlace(original, item)).toBe(true)
      const world = new CollisionMap(designWalls(original), [...original.items, item], new Map())
      const p = { x: 4910, z: 6400 }
      world.move(p, 0, -2680)
      expect(p.z).toBeCloseTo(3720)
    },
  )

  it('fits a kitchen unit even when the free tolerance is smaller than a grid step', () => {
    const withoutKitchen = {
      ...original,
      items: original.items.filter((i) => i.kind !== 'kitchen'),
    }
    const item = findPlacement(withoutKitchen, { ...chair, kind: 'kitchen' }, { x: 3800, z: 4500 })!
    expect(item.rotation).toBe(90)
    expect(canPlace(withoutKitchen, item)).toBe(true)
    expect(findPlacement(empty, { ...chair, width: 12000, depth: 12000 }, chair)).toBeUndefined()
  })
})

describe('saved design shape', () => {
  it('validates room IDs, editable partitions, unique object IDs and catalog entries', () => {
    const wall = partition({ x: 700, z: 1500 }, { x: 2200, z: 1500 })
    expect(isDesign({ ...empty, partitions: [wall], floors: { living: 'stone' } })).toBe(true)
    expect(isDesign({ ...empty, partitions: [{ ...wall, openings: false }] })).toBe(false)
    expect(isDesign({ ...empty, removed: ['spine'] })).toBe(false)
    expect(isDesign({ ...empty, items: [{ ...chair, x: 8000, z: 4600 }] })).toBe(false)
    expect(isDesign({ ...empty, items: [chair, chair] })).toBe(false)
    expect(isDesign({ ...empty, items: [{ ...chair, kind: 'toString' }] })).toBe(false)
    expect(isDesign({ ...empty, floors: { garage: 'floor' } })).toBe(false)
    expect(isDesign({ ...empty, floors: { living: 'plaster' } })).toBe(false)
    expect(uniqueId()).not.toBe(uniqueId())
  })
})
