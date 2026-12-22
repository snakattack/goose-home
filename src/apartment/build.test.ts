import {
  Mesh,
  MeshStandardMaterial,
  Raycaster,
  Texture,
  TextureLoader,
  Vector3,
  type Group,
} from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Materials } from '../scene/materials'
import { buildApartment } from './build'
import { walls } from './plan'
import { heights } from './types'

const materials = new Materials('mobile', () => {})
const options = { cutHeight: 1120, floors: {}, wallColor: '#efebe3' }

beforeEach(() => {
  // Use actual Three.js geometry and materials without requiring a browser image loader.
  vi.spyOn(TextureLoader.prototype, 'load').mockImplementation(() => new Texture())
})

afterEach(() => vi.restoreAllMocks())

function ray(group: Group, from: [number, number, number], direction: [number, number, number]) {
  group.updateMatrixWorld(true)
  const caster = new Raycaster(new Vector3(...from), new Vector3(...direction))
  return caster.intersectObject(group)[0]
}

describe('architectural meshes', () => {
  it('previews the selected finishes in the editor without changing the drawing mode', () => {
    const { group } = buildApartment(walls, materials, {
      ...options,
      mode: 'plan',
      floors: { living: 'stone' },
      previewFinishes: true,
    })
    const floor = ray(group, [1, 4, 4], [0, -1, 0]).object as Mesh
    expect(floor.material).toBe(materials.finish('stone'))
    const wall = ray(group, [1, 4, 2.86], [0, -1, 0]).object as Mesh
    expect(wall.material).toBe(materials.finish('plaster', options.wallColor))
  })

  it('closes the horizontal section and leaves the window recess open', () => {
    const { group } = buildApartment(walls, materials, { ...options, mode: 'cut' })
    const cap = ray(group, [1, 4, 2.86], [0, -1, 0])
    expect(cap.point.y).toBeCloseTo(options.cutHeight / 1000)
    expect(cap.object.userData.wallId).toBe('living-north')
    expect(ray(group, [-0.1, 4, 1.25], [0, -1, 0]).point.y).toBeCloseTo(0.824)
    expect(ray(group, [4.12, 4, 2.86], [0, -1, 0]).point.y).toBeCloseTo(0)
  })

  it('keeps a visible jamb but removes internal faces above and below the opening', () => {
    const { group } = buildApartment(walls, materials, { ...options, mode: 'walk' })
    const across = (height: number) => ray(group, [-0.43, height, 1.1], [0, 0, -1])
    expect(across(1.65).point.z).toBeCloseTo(0.66)
    expect(across(2.55)?.point.z ?? 0).toBeLessThan(0.01)
    expect(across(0.45)?.point.z ?? 0).toBeLessThan(0.01)
  })

  it('exposes only the part of a wall end left visible by the adjoining partition', () => {
    const full = buildApartment(walls, materials, { ...options, mode: 'walk' })
    const opened = buildApartment(
      walls.filter((wall) => wall.id !== 'living-south'),
      materials,
      { ...options, mode: 'walk' },
    )
    const joint = (group: Group) => ray(group, [5.7, 1.5, 7.12], [1, 0, 0])
    expect(joint(full.group)).toBeUndefined()
    expect(joint(opened.group).point.x).toBeCloseTo(5.98)
  })

  it('keeps floor and ceiling continuous after a partition is removed', () => {
    const noPartitions = walls.filter((w) => !w.editable)
    const { group } = buildApartment(noPartitions, materials, { ...options, mode: 'walk' })
    const from: [number, number, number] = [1, 1.65, 2.86]
    expect(ray(group, from, [0, -1, 0]).point.y).toBeCloseTo(0)
    expect(ray(group, from, [0, 1, 0]).point.y).toBeCloseTo(heights.ceiling / 1000)
  })

  it('hides the ends of the floor and ceiling slabs across the living room passage', () => {
    const { group } = buildApartment(walls, materials, { ...options, mode: 'walk' })
    for (const y of [-0.007, heights.ceiling / 1000 + 0.01]) {
      // Neither side of the 80 mm strip under the partition should show a seam.
      const fromEntry = ray(group, [4.1, y, 7.5], [0, 0, -1])
      const fromLiving = ray(group, [4.1, y, 6.8], [0, 0, 1])
      expect(fromEntry?.point.z ?? 0).toBeLessThan(7)
      expect(fromLiving?.point.z ?? Infinity).toBeGreaterThan(7.2)
    }
  })

  it('clads only the wet side of a room and keeps the chosen wall tint', () => {
    const { group } = buildApartment(walls, materials, { ...options, mode: 'walk' })
    const lookup = (x: number, z: number, direction: number) =>
      (ray(group, [x, 1.65, z], [0, 0, direction]).object as Mesh).material
    const wet = lookup(5.2, 1, -1)
    if (!(wet instanceof MeshStandardMaterial)) throw new Error('Missing cladding material')
    expect(wet.map).toBe(materials.finish('stone').map)
    expect(wet.color.b).toBeGreaterThan(wet.color.r)
    const painted = materials.finish('plaster', options.wallColor)
    // One continuous north wall backs a bedroom, laundry and the smaller bathroom.
    expect(lookup(1.2, 1, -1)).toBe(painted)
    expect(lookup(7.5, 1, -1)).toBe(wet)
    expect(lookup(7.05, 1, 1)).toBe(wet)
    expect(lookup(7.05, 2, -1)).toBe(painted)
  })

  it('removes cladding, architraves and switches together with their wall', () => {
    const full = buildApartment(walls, materials, { ...options, mode: 'walk' })
    const edited = buildApartment(
      walls.filter((w) => w.id !== 'bath-door'),
      materials,
      { ...options, mode: 'walk' },
    )
    const hit = (group: Group, x: number, y: number) => ray(group, [x, y, 7.8], [0, 0, 1])
    expect(hit(full.group, 5.36, 0.98).point.z).toBeLessThan(8.3)
    expect(hit(full.group, 5.19, 1.4).point.z).toBeLessThan(8.3)
    for (const [x, y] of [
      [5.36, 0.98],
      [5.19, 1.4],
      [4.98, 2.24],
    ]) {
      expect(hit(edited.group, x, y).point.z).toBeGreaterThan(10)
    }
  })

  it('opens a picked door in place and keeps the outside entrance closed', () => {
    const { group, setDoor } = buildApartment(walls, materials, { ...options, mode: 'walk' })
    const throughDoor = () => ray(group, [5.7, 1.65, 2.2], [1, 0, 0])
    setDoor('bedroom', 0)
    const closed = throughDoor()
    expect(closed.object.userData.doorId).toBe('bedroom')
    setDoor('bedroom', 1)
    expect(throughDoor().point.x).toBeGreaterThan(11)
    setDoor('bedroom', 0)
    expect(throughDoor().object).toBe(closed.object)
    setDoor('entry', 1)
    expect(ray(group, [7, 1.65, 9.2], [0, 0, 1]).point.z).toBeLessThan(10.27)
  })

  it('draws the geometric swing symbol in plan view', () => {
    const { group } = buildApartment(walls, materials, { ...options, mode: 'plan' })
    const arc = ray(group, [6.472 + 0.84 / Math.SQRT2, 4, 2.695 - 0.84 / Math.SQRT2], [0, -1, 0])
    expect(arc.point.y).toBeGreaterThan(1)
  })
})
