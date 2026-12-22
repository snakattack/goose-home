import { Group, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { expect, it, vi } from 'vitest'
import { ReflectionAnchor } from '../furniture/model'
import { Reflections } from './reflections'

it('maps all four corners of a rotated mirror to the full texture in one off-axis pass', () => {
  const scene = new Scene()
  const items = new Group()
  const anchor = new ReflectionAnchor('screen')
  scene.add(items.add(anchor))
  anchor.position.set(1.6, 1.2, 3.35)
  anchor.scale.set(1.2, 0.62, 1)
  anchor.rotation.y = 0.48
  const eye = new PerspectiveCamera(72, 1.5, 0.03, 100)
  eye.position.set(1.25, 1.65, 4.9)
  eye.lookAt(anchor.position)
  const projection = eye.projectionMatrix.clone()
  const reflections = new Reflections()
  reflections.update(items, eye)
  const pose = eye.matrixWorld.clone()
  scene.updateMatrixWorld()
  const mirror = anchor.children[0]
  if (!(mirror instanceof Reflector) || Array.isArray(mirror.material))
    throw new Error('Missing reflector')

  // Run Three's projection and clipping logic without needing a WebGL context.
  const renderer: WebGLRenderer = Object.create(WebGLRenderer.prototype)
  Object.assign(renderer, {
    xr: {},
    shadowMap: {},
    state: { buffers: { depth: { setMask: vi.fn() } } },
    getRenderTarget: () => null,
    setRenderTarget: vi.fn(),
    render: vi.fn(),
  })
  mirror.onBeforeRender(renderer, scene, eye, mirror.geometry, mirror.material, items)
  expect(renderer.render).toHaveBeenCalledOnce()
  expect(eye.matrixWorld).toEqual(pose)
  expect(eye.projectionMatrix).toEqual(projection)
  const expected = anchor.worldToLocal(eye.position.clone())
  expected.z *= -1
  const reflected = anchor.worldToLocal(mirror.camera.position.clone())
  expect(reflected.distanceTo(expected)).toBeLessThan(1e-6)
  for (const x of [-1, 1])
    for (const y of [-1, 1]) {
      const corner = new Vector3(x / 2, y / 2, 0)
        .applyMatrix4(mirror.matrixWorld)
        .project(mirror.camera)
      expect(corner.x).toBeCloseTo(-x, 6)
      expect(corner.y).toBeCloseTo(y, 6)
    }
  reflections.clear()
})
