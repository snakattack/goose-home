import {
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
  type FramebufferTexture,
  type Vector2,
} from 'three'
import { afterEach, expect, it, vi } from 'vitest'
import { Shading } from './shading'

afterEach(() => vi.unstubAllGlobals())

it('restarts four stationary samples after movement and restores the original camera', () => {
  vi.stubGlobal('WebGL2RenderingContext', class {})
  const scene = new Scene()
  const camera = new PerspectiveCamera()
  camera.setViewOffset(900, 600, 0, 64, 900, 600)
  const projection = camera.projectionMatrix.clone()
  const inverse = camera.projectionMatrixInverse.clone()
  const views: string[] = []
  const copies = vi.fn<(image: FramebufferTexture) => void>()
  const renderer: WebGLRenderer = Object.create(WebGLRenderer.prototype)
  Object.assign(renderer, {
    extensions: { has: () => true },
    getContext: () => ({ TEXTURE0: 0 }),
    getDrawingBufferSize: (size: Vector2) => size.set(900, 600),
    setRenderTarget: vi.fn(),
    state: { activeTexture: vi.fn() },
    copyFramebufferToTexture: copies,
    render: (object: unknown) => {
      if (object === scene) views.push(camera.projectionMatrix.elements.slice(8, 10).join(','))
    },
  })

  const shading = new Shading(renderer)
  const draw = () => shading.render(scene, camera, 'high', 'walk')
  const sample = () => shading.refine(scene, camera)
  draw()
  expect(copies).not.toHaveBeenCalled()
  expect(sample()).toBe(true)
  const cleared = vi.fn()
  const [interrupted] = copies.mock.calls[0]
  interrupted.addEventListener('dispose', cleared)

  camera.position.x += 0.6
  views.length = 0
  draw()
  expect(cleared).toHaveBeenCalledOnce()
  copies.mockClear()
  expect([sample(), sample(), sample(), sample()]).toEqual([true, true, true, false])
  expect(views).toHaveLength(5)
  expect(new Set(views).size).toBe(5)
  expect(copies).toHaveBeenCalledTimes(4)
  expect(copies.mock.calls[0][0]).not.toBe(interrupted)
  expect(camera.projectionMatrix).toEqual(projection)
  expect(camera.projectionMatrixInverse).toEqual(inverse)
  shading.dispose()
})
