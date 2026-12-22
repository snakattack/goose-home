import { CircleGeometry, Group, PerspectiveCamera, Texture, TextureLoader, Vector3 } from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Materials } from '../scene/materials'
import { Reflections } from '../scene/reflections'
import { applyFurnitureTransform, createFurniture } from './build'
import { initialFurniture } from './catalog'
import { ReflectionAnchor } from './model'

const items = new Group()
const camera = new PerspectiveCamera(72, 1, 0.03, 80)
const reflections = new Reflections()
let materials: Materials

beforeEach(() => {
  vi.spyOn(TextureLoader.prototype, 'load').mockImplementation(() => new Texture())
  materials = new Materials('mobile', () => {})
})

afterEach(() => {
  reflections.clear()
  items.clear()
  materials.dispose()
  vi.restoreAllMocks()
})

function add(id: string) {
  const item = initialFurniture.find((item) => item.id === id)!
  const group = createFurniture(item, materials)
  applyFurnitureTransform(group, item)
  items.add(group)
  const anchor = group.children.find((piece) => piece instanceof ReflectionAnchor)
  if (!(anchor instanceof ReflectionAnchor)) throw new Error('Missing mirror for ' + id)
  return anchor
}

function face(anchor: ReflectionAnchor, distance: number) {
  const p = anchor.getWorldPosition(new Vector3())
  camera.position.copy(p).addScaledVector(anchor.getWorldDirection(new Vector3()), distance)
  camera.lookAt(p)
  reflections.update(items, camera)
}

function active() {
  return items.getObjectByProperty('type', 'Reflector')
}

describe('planar reflections', () => {
  it('keeps the round mirror circular on the narrow vanity', () => {
    const anchor = add('small-vanity')
    const size = anchor.getWorldScale(new Vector3())
    expect(size.x).toBeCloseTo(size.y)
  })

  it('moves one reflector between round glass, the entry mirror and a dim screen', () => {
    const sink = add('main-vanity')
    const hall = add('hall-bench')
    const screen = add('living-tv')
    face(sink, 1.15)
    const mirror = active()
    if (!(mirror instanceof Reflector) || Array.isArray(mirror.material))
      throw new Error('Missing reflector')
    expect(mirror.parent).toBe(sink)
    expect(mirror.geometry).toBeInstanceOf(CircleGeometry)
    const alpha = mirror.material.blendAlpha
    face(hall, 0.8)
    expect(mirror.parent).toBe(hall)
    expect(mirror.geometry).not.toBeInstanceOf(CircleGeometry)
    face(screen, 1)
    expect(mirror.parent).toBe(screen)
    expect(mirror.material.blendAlpha).toBeLessThan(alpha)
    const release = vi.spyOn(mirror.getRenderTarget(), 'dispose')
    reflections.clear()
    reflections.clear()
    expect(release).toHaveBeenCalledOnce()
    expect(active()).toBeUndefined()
  })

  it('skips another room, a back face and the area behind the camera', () => {
    const screen = add('living-tv')
    face(screen, 5.1)
    expect(active()).toBeUndefined()
    face(screen, -0.06)
    expect(active()).toBeUndefined()
    face(screen, 1.2)
    expect(active()?.parent).toBe(screen)
    camera.rotateY(Math.PI)
    reflections.update(items, camera)
    expect(active()).toBeUndefined()
  })

  it('uses the nearest visible surface after moving furniture', () => {
    const screen = add('living-tv')
    const other = add('living-tv')
    other.parent!.position.z += 0.7
    face(screen, 2)
    expect(active()?.parent).toBe(other)
    other.parent!.visible = false
    reflections.update(items, camera)
    expect(active()?.parent).toBe(screen)
  })
})
