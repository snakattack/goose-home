import { Group, Mesh, MeshStandardMaterial, Scene, ShaderMaterial } from 'three'
import { describe, expect, it } from 'vitest'
import { planBounds, walls } from '../apartment/plan'
import { Daylight, DaylightField } from './daylight'

function probe(field: DaylightField, x: number, z: number) {
  const [left, top, right, bottom] = planBounds
  const { width, height, data } = field.image
  const i = Math.floor(((x - left) * width) / (right - left))
  const j = Math.floor(((z - top) * height) / (bottom - top))
  const index = 4 * (i + j * width)
  return { energy: data[index], x: data[index + 1] - 127.5, z: data[index + 2] - 127.5 }
}

describe('daylight from the apartment openings', () => {
  it('fades towards the island and comes from the opposite side in the main bedroom', () => {
    const field = new DaylightField(walls)
    field.update(new Map())
    const sill = probe(field, 400, 3800)
    const table = probe(field, 1600, 3800)
    const island = probe(field, 4150, 3800)
    expect(sill.energy).toBeGreaterThan(table.energy)
    expect(table.energy).toBeGreaterThan(island.energy)
    expect(sill.x).toBeLessThan(0)
    expect(probe(field, 10000, 1300).x).toBeGreaterThan(0)
    expect(probe(field, 4800, 9300).energy).toBe(0)
  })

  it('admits light through a partly open door and blocks it when closed', () => {
    const field = new DaylightField(walls)
    function energy(ratio: number) {
      field.update(new Map([['boy', ratio]]))
      return probe(field, 3900, 2150).energy
    }
    const opened = energy(1),
      partial = energy(0.5)
    expect(partial).toBeLessThan(opened)
    expect(partial).toBeGreaterThan(0)
    expect(energy(0)).toBe(0)
    expect(energy(1)).toBe(opened)
  })

  it('respects an added opaque partition', () => {
    const field = new DaylightField([
      ...walls,
      { id: 'half', axis: 'z', at: 3000, thickness: 100, start: 2840, end: 7140 },
    ])
    field.update(new Map())
    expect(probe(field, 1800, 4120).energy).toBeGreaterThan(0)
    expect(probe(field, 4150, 4120).energy).toBe(0)
  })

  it('binds late furniture once, leaves reflector shaders alone and releases listeners', () => {
    const scene = new Scene()
    const group = new Group()
    scene.add(group)
    const daylight = new Daylight()
    const door = new Map<string, number>()
    daylight.update(scene, walls, door, false)
    const mat = new MeshStandardMaterial()
    const original = mat.onBeforeCompile
    group.add(new Mesh(undefined, mat))
    expect(mat.onBeforeCompile).toBe(original)
    daylight.update(scene, walls, door, true)
    expect(mat.onBeforeCompile).not.toBe(original)
    const late = new MeshStandardMaterial()
    const mirror = new ShaderMaterial()
    const untouched = mirror.onBeforeCompile
    group.add(new Group().add(new Mesh(undefined, late), new Mesh(undefined, mirror)))
    expect(late.onBeforeCompile).toBe(mat.onBeforeCompile)
    expect(mirror.onBeforeCompile).toBe(untouched)
    const version = mat.version
    daylight.update(scene, walls, door, true)
    expect(mat.version).toBe(version)
    daylight.dispose()
    expect(mat.onBeforeCompile).toBe(original)
    expect(late.onBeforeCompile).toBe(original)
    group.add(new Mesh(undefined, late))
    expect(late.onBeforeCompile).toBe(original)
  })
})
