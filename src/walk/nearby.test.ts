import { describe, expect, it } from 'vitest'
import { rooms, walls } from '../apartment/plan'
import type { Wall } from '../apartment/types'
import { nearbyDoor } from './nearby'

const west = { x: -1, z: 0 }
const east = { x: 1, z: 0 }
const south = { x: 0, z: 1 }
const origin = { x: 0, z: 0 }

function doorway(id: string, at: number): Wall {
  return {
    id,
    axis: 'x',
    at,
    thickness: 100,
    start: -1500,
    end: 1500,
    openings: [{ id, kind: 'door', start: -450, end: 450 }],
  }
}

describe('nearby door interaction', () => {
  it('selects the nearer visible opening in either array order', () => {
    const near = doorway('near', 800)
    const far = doorway('far', 1600)
    expect(nearbyDoor([near, far], origin, south)).toBe('near')
    expect(nearbyDoor([far, near], origin, south)).toBe('near')
  })

  it('allows a small aiming error, ignoring side, rear and distant doors', () => {
    const wall = doorway('door', 1800)
    expect(nearbyDoor([wall], origin, { x: Math.sin(0.3), z: Math.cos(0.3) })).toBe('door')
    expect(nearbyDoor([wall], origin, east)).toBeUndefined()
    expect(nearbyDoor([wall], { x: 0, z: 2300 }, south)).toBeUndefined()
    expect(nearbyDoor([wall], { x: 0, z: -500 }, south)).toBeUndefined()
  })

  it('keeps a wide doorway selectable up close when looking through one side', () => {
    const wall = doorway('door', 350)
    expect(nearbyDoor([wall], { x: 300, z: 0 }, south)).toBe('door')
    expect(nearbyDoor([wall], { x: 430, z: 0 }, south)).toBeUndefined()
  })

  it('checks the full sight line through walls, passages and windows', () => {
    const target = doorway('far', 1500)
    const divider = doorway('divider', 800)
    divider.openings = []
    expect(nearbyDoor([target, divider], origin, south)).toBeUndefined()
    divider.openings = [{ id: 'gap', kind: 'passage', start: -350, end: 350 }]
    expect(nearbyDoor([target, divider], origin, south)).toBe('far')
    divider.openings[0].kind = 'window'
    expect(nearbyDoor([target, divider], origin, south)).toBeUndefined()
  })

  it('recognises real openings on both sides and skips the entrance and removed walls', () => {
    const hall = rooms.find((room) => room.id === 'hall')!.spawn
    const balcony = rooms.find((room) => room.id === 'balcony')!.spawn
    expect(nearbyDoor(walls, hall, west)).toBe('boy')
    expect(nearbyDoor(walls, hall, east)).toBe('bedroom')
    expect(
      nearbyDoor(
        walls.filter((w) => w.id !== 'boy-door'),
        hall,
        west,
      ),
    ).toBeUndefined()
    expect(nearbyDoor(walls, balcony, west)).toBe('balcony')
    expect(nearbyDoor(walls, { x: 11250, z: 1330 }, east)).toBe('balcony')
    expect(nearbyDoor(walls, { x: 7250, z: 9140 }, south)).toBeUndefined()
  })
})
