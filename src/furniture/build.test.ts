import { Box3, Mesh, Texture, TextureLoader, Vector3, type Group } from 'three'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { roomAt } from '../apartment/plan'
import { canPlace, original } from '../editor/design'
import { Materials } from '../scene/materials'
import {
  applyFurnitureTransform,
  createFurniture,
  furnitureCutKey,
  setFurnitureLighting,
} from './build'
import { catalog, initialFurniture } from './catalog'
import type { FurnitureItem, FurnitureKind } from './types'

let materials: Materials

beforeEach(() => {
  vi.spyOn(TextureLoader.prototype, 'load').mockImplementation(() => new Texture())
  materials = new Materials('mobile', () => {})
})

afterEach(() => {
  materials.dispose()
  vi.restoreAllMocks()
})

function bounds(group: Group) {
  const box = new Box3()
  group.updateMatrixWorld()
  for (const mesh of group.children)
    if (!mesh.userData.contactShadow) box.expandByObject(mesh, true)
  return box
}

function sample(kind: FurnitureKind): FurnitureItem {
  return { kind, id: 'sample', x: 2000, z: 1500, rotation: 90 }
}

describe('furniture', () => {
  it('fits the initial design, including the door swings and actual mesh bounds', () => {
    expect(new Set(initialFurniture.map((item) => item.id)).size).toBe(initialFurniture.length)
    for (const item of initialFurniture) {
      expect(canPlace(original, item), item.id).toBe(true)
      const group = createFurniture(item, materials)
      applyFurnitureTransform(group, item)
      const box = bounds(group)
      const room = roomAt(item.x, item.z)
      for (const x of [box.max.x, box.min.x])
        for (const z of [box.max.z, box.min.z]) {
          expect(roomAt(x * 1000, z * 1000)?.id, item.id).toBe(room?.id)
        }
    }
  })

  it('keeps all catalog items finite, with geometry batched by material', () => {
    for (const kind of Object.keys(catalog) as FurnitureKind[]) {
      const group = createFurniture(sample(kind), materials)
      const size = bounds(group).getSize(new Vector3())
      expect(
        size.toArray().every((n) => Number.isFinite(n) && n > 0),
        kind,
      ).toBe(true)
      const meshes = group.children.filter((child) => child instanceof Mesh)
      const finishes = new Set(meshes.map((mesh) => mesh.material))
      expect(finishes.size, kind).toBe(meshes.length)
      for (const mesh of meshes) {
        for (const attr of ['color', 'normal', 'uv']) {
          const values = mesh.geometry.getAttribute(attr).array
          expect(values.every(Number.isFinite), kind + ' ' + attr).toBe(true)
        }
      }
    }
  })

  it('shares and releases the procedural foliage map', () => {
    const leaves = (kind: FurnitureKind) => {
      const group = createFurniture(sample(kind), materials)
      const mesh = group.children.find(
        (m) => m instanceof Mesh && m.material.name === 'furniture-leaf',
      )
      if (!(mesh instanceof Mesh) || !(mesh.material.map instanceof Texture))
        throw new Error('Missing leaf map')
      return mesh.material.map
    }
    const texture = leaves('plant')
    expect(leaves('diningTable')).toBe(texture)
    const dispose = vi.spyOn(texture, 'dispose')
    materials.dispose()
    expect(dispose).toHaveBeenCalledOnce()
  })

  it('faces west after a clockwise quarter turn and has no cumulative offset', () => {
    const item = sample('desk')
    const group = createFurniture(item, materials)
    applyFurnitureTransform(group, item)
    applyFurnitureTransform(group, item)
    expect(group.position.toArray()).toEqual([2, 0, 1.5])
    expect(group.getWorldDirection(new Vector3()).x).toBeCloseTo(-1)
    expect(bounds(group).getSize(new Vector3()).z).toBeCloseTo(catalog.desk.width / 1000)
  })

  it('scales accessories together with the edited footprint', () => {
    const item = { ...sample('desk'), width: 935, depth: 480, rotation: 0 }
    const group = createFurniture(item, materials)
    applyFurnitureTransform(group, item)
    const extent = bounds(group).getSize(new Vector3())
    expect(extent.x).toBeCloseTo(item.width / 1000)
    expect(extent.z).toBeCloseTo(item.depth / 1000)
  })

  it('stores the selected tint in the item geometry without recolouring adjacent pieces', () => {
    const seat = (color: string) => {
      const group = createFurniture({ ...sample('chair'), color }, materials)
      const mesh = group.children.find(
        (m) => m instanceof Mesh && m.material.name === 'furniture-fabric',
      )
      if (!(mesh instanceof Mesh)) throw new Error('Missing upholstery')
      return mesh
    }
    const first = seat('#ff0000')
    const second = seat('#00ff00')
    expect(first.material).toBe(second.material)
    expect(first.geometry.getAttribute('color').getX(0)).toBeCloseTo(1)
    expect(second.geometry.getAttribute('color').getX(0)).toBeCloseTo(0)
  })

  it('reduces tall items in cut view while keeping the lower geometry visible', () => {
    for (const kind of Object.keys(catalog) as FurnitureKind[]) {
      if (!furnitureCutKey(kind, 1150)) continue
      const item = sample(kind)
      const cut = bounds(createFurniture(item, materials, 1150))
      const full = bounds(createFurniture(item, materials))
      expect(cut.max.y, kind).toBeLessThan(full.max.y)
      expect(cut.max.y, kind).toBeGreaterThan(0.6)
      expect(cut.min.y, kind).toBeCloseTo(full.min.y)
    }
  })

  it('shares the light finish and releases it when switching material sets', () => {
    const group = createFurniture(sample('nightstand'), materials)
    const lamp = group.children.find(
      (m) => m instanceof Mesh && m.material.name === 'furniture-light',
    )
    if (!(lamp instanceof Mesh)) throw new Error('Missing lamp')
    const day = lamp.material.emissiveIntensity
    setFurnitureLighting(materials, true)
    expect(lamp.material.emissiveIntensity).toBeGreaterThan(day)
    setFurnitureLighting(materials, false)
    expect(lamp.material.emissiveIntensity).toBe(day)
    const dispose = vi.spyOn(lamp.material, 'dispose')
    materials.dispose()
    expect(dispose).toHaveBeenCalledOnce()
  })
})
