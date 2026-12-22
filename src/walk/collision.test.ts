import { describe, expect, it } from 'vitest'
import { roomAt, rooms, walls } from '../apartment/plan'
import type { Point, RoomId } from '../apartment/types'
import { catalog, initialFurniture } from '../furniture/catalog'
import { CollisionMap } from './collision'

function room(id: RoomId) {
  return rooms.find((r) => r.id === id)!
}

describe('walking in the furnished apartment', () => {
  it('places the camera at each room start, even with all doors shut', () => {
    for (const ratio of [0, 1]) {
      const world = new CollisionMap(
        walls,
        initialFurniture,
        new Map(rooms.map((r) => [r.id, ratio])),
      )
      for (const r of rooms) expect(world.spawn(r), r.name).toEqual(r.spawn)
    }
  })

  it('walks from the entrance to the loggia through the kitchen and bedroom', () => {
    const world = new CollisionMap(walls, initialFurniture, new Map())
    const p = { ...room('entry').spawn }
    const route = [
      [7220, 7610],
      [4210, 7610],
      [4210, 6400],
      [4910, 6400],
      [4910, 3720],
      [4200, 3720],
      [4200, 2280],
      [8700, 2280],
      [8700, 2530],
      [11230, 2530],
      [11230, 1340],
      [12680, 1340],
    ]
    for (const [x, z] of route) {
      world.move(p, x - p.x, z - p.z)
      expect(p.x).toBeCloseTo(x)
      expect(p.z).toBeCloseTo(z)
    }
    expect(roomAt(p.x, p.z)?.id).toBe('balcony')
  })

  it('connects every starting point to the entrance without crossing a solid boundary', () => {
    const world = new CollisionMap(walls, initialFurniture, new Map())
    const queue = [room('entry').spawn]
    const visited = new Set<string>()
    const remaining = new Set(rooms)
    const step = 60
    for (let i = 0; i < queue.length; i++) {
      const { x, z } = queue[i]
      for (const r of remaining) {
        if (Math.abs(r.spawn.x - x) < step && Math.abs(r.spawn.z - z) < step) remaining.delete(r)
      }
      for (const p of [
        { x: x + step, z },
        { x: x - step, z },
        { x, z: z + step },
        { x, z: z - step },
      ]) {
        const key = p.x + ',' + p.z
        if (visited.has(key)) continue
        visited.add(key)
        if (!world.canStand(p)) continue
        if (!roomAt(p.x, p.z)) throw new Error('Exited the apartment at ' + key)
        queue.push(p)
      }
    }
    expect([...remaining].map((r) => r.id)).toEqual([])
  })

  it('finds a new start within the requested room after a furniture edit', () => {
    const living = room('living')
    const world = new CollisionMap(
      walls,
      [...initialFurniture, { id: 'extra', kind: 'chair', rotation: 45, ...living.spawn }],
      new Map(),
    )
    const p = world.spawn(living)!
    expect(p).not.toEqual(living.spawn)
    expect(world.canStand(p)).toBe(true)
    expect(roomAt(p.x, p.z)?.id).toBe(living.id)
  })
})

describe('movement and doors', () => {
  it('opens the laundry from inside, leaving room to walk along the hallway', () => {
    const doors = new Map([['laundry', 0]])
    const world = new CollisionMap(walls, initialFurniture, doors)
    const wall = walls.find((w) => w.id === 'laundry-door')!
    const opening = wall.openings![0]
    const p = { ...room('laundry').spawn }
    expect(world.canSwing(p, wall, opening, 1)).toBe(true)
    expect(world.canSwing({ x: 4930, z: 2230 }, wall, opening, 1)).toBe(false)
    doors.set('laundry', 1)
    world.move(p, 160, 0)
    world.move(p, 0, 910)
    expect(p.x).toBeCloseTo(5290)
    expect(p.z).toBeCloseTo(2260)
    world.move(p, -1100, 0)
    expect(p.x).toBeCloseTo(room('hall').spawn.x)
    expect(p.z).toBeCloseTo(room('hall').spawn.z)
  })

  it('slides along walls and cannot tunnel through windows or the locked entrance', () => {
    const world = new CollisionMap(walls, [], new Map())
    const p = { x: 1000, z: 1300 }
    world.move(p, -5000, 750)
    expect(p.x).toBeCloseTo(200)
    expect(p.z).toBeCloseTo(2050)
    const start = { ...room('entry').spawn }
    world.move(start, 0, 5000)
    expect(start.z).toBeCloseTo(9690)
  })

  it('treats the bed as solid, but does not block on a rug', () => {
    const world = new CollisionMap(walls, initialFurniture, new Map())
    const p = { x: 1800, z: 1880 }
    world.move(p, 0, -1800)
    const bed = initialFurniture.find((item) => item.id === 'boy-bed')!
    expect(p.z).toBeCloseTo(bed.z + catalog.bedSingle.width / 2 + 200)
  })

  it('updates the door collider from the live map and rejects a swing through the player', () => {
    const doors = new Map([['boy', 0]])
    const world = new CollisionMap(walls, [], doors)
    const p: Point = { x: 4100, z: 2200 }
    world.move(p, -1300, 0)
    expect(p.x).toBeGreaterThan(3750)
    const wall = walls.find((w) => w.id === 'boy-door')!
    const opening = wall.openings![0]
    expect(world.canSwing(p, wall, opening, 1)).toBe(true)
    expect(world.canSwing({ x: 3200, z: 2200 }, wall, opening, 1)).toBe(false)
    doors.set('boy', 0.5)
    expect(world.canStand({ x: 3200, z: 2200 })).toBe(false)
    world.move(p, -600, 0)
    expect(p.z).toBeLessThan(2200)
    doors.set('boy', 1)
    expect(world.canStand({ x: 3200, z: 2200 })).toBe(true)
    world.move(p, -1200, 0)
    expect(p.x).toBeLessThan(3000)
  })
})
