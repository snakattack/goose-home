import {
  Box3,
  CircleGeometry,
  ConstantAlphaFactor,
  CustomBlending,
  Frustum,
  LinearMipmapLinearFilter,
  Matrix4,
  OneMinusConstantAlphaFactor,
  PerspectiveCamera,
  PlaneGeometry,
  Vector3,
  type Group,
} from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { roomAt } from '../apartment/plan'
import { ReflectionAnchor } from '../furniture/model'

const unitPlane = new Box3(new Vector3(-0.5, -0.5, 0), new Vector3(0.5, 0.5, 0))

// Frame the entire mirror in the existing target, even for an oblique view.
// The stock Reflector still handles clipping and the single reflected pass.
function frameMirror(reflector: Reflector) {
  const view = new PerspectiveCamera()
  const offset = new Vector3()
  const render = reflector.onBeforeRender.bind(reflector)
  reflector.onBeforeRender = (renderer, scene, camera, ...rest) => {
    if (!(camera instanceof PerspectiveCamera)) return
    const surface = reflector.matrixWorld
    const { x: w, y: h } = offset.setFromMatrixScale(surface)
    view.matrixWorld.extractRotation(surface).copyPosition(camera.matrixWorld)
    view.matrixWorldInverse.copy(view.matrixWorld).invert()
    offset.setFromMatrixPosition(surface).applyMatrix4(view.matrixWorldInverse)
    const { x, y, z: d } = offset.negate()
    if (d <= 0 || d >= camera.far) return
    view.near = d
    view.far = camera.far
    view.viewport = camera.viewport
    // Reflector reverses the horizontal axis in its virtual camera.
    view.projectionMatrix.makePerspective(x - w / 2, x + w / 2, h / 2 - y, -h / 2 - y, d, view.far)
    render(renderer, scene, view, ...rest)
  }
}

function makeSurface() {
  const rectangle = new PlaneGeometry()
  const disc = new CircleGeometry(0.5, 36)
  const reflector = new Reflector(rectangle, {
    textureWidth: 768,
    textureHeight: 768,
    multisample: 0,
    color: 0xb9bdbc,
    clipBias: 0.001,
  })
  const { texture } = reflector.getRenderTarget()
  texture.generateMipmaps = true
  texture.minFilter = LinearMipmapLinearFilter
  texture.anisotropy = 4
  frameMirror(reflector)
  // The stock reflector shader outputs opaque fragments. Constant blending lets
  // the black screen stay dark without maintaining a second shader.
  const coating = Object.assign(reflector.material, {
    transparent: true,
    depthWrite: false,
    blending: CustomBlending,
    blendSrc: ConstantAlphaFactor,
    blendDst: OneMinusConstantAlphaFactor,
    blendAlpha: 1,
  })
  return { reflector, coating, rectangle, disc }
}

/** One render target for the nearest visible mirror in the player's room.
 * Reflector hides itself during the mirror pass, so reflection can't recurse.
 */
export class Reflections {
  private surface?: ReturnType<typeof makeSurface>
  private readonly frustum = new Frustum()
  private readonly matrix = new Matrix4()
  private readonly bounds = new Box3()
  private readonly eye = new Vector3()
  private readonly center = new Vector3()
  private readonly normal = new Vector3()

  private nearest(items: Group, camera: PerspectiveCamera) {
    const eye = camera.getWorldPosition(this.eye)
    const room = roomAt(eye.x * 1000, eye.z * 1000)
    if (!room) return
    this.frustum.setFromProjectionMatrix(
      this.matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
    )
    let nearest: ReflectionAnchor | undefined
    let best = Infinity
    items.traverseVisible((anchor) => {
      if (!(anchor instanceof ReflectionAnchor)) return
      const center = anchor.getWorldPosition(this.center)
      if (roomAt(center.x * 1000, center.z * 1000) !== room) return
      const distance = center.sub(eye).lengthSq()
      if (
        distance >= best ||
        center.dot(this.normal.setFromMatrixColumn(anchor.matrixWorld, 2)) >= 0
      )
        return
      if (!this.frustum.intersectsBox(this.bounds.copy(unitPlane).applyMatrix4(anchor.matrixWorld)))
        return
      nearest = anchor
      best = distance
    })
    return nearest
  }

  update(items: Group, camera: PerspectiveCamera): void {
    const anchor = this.nearest(items, camera)
    if (!anchor) {
      this.surface?.reflector.removeFromParent()
      return
    }
    const { reflector, rectangle, disc, coating } = (this.surface ??= makeSurface())
    if (reflector.parent === anchor) return
    reflector.geometry = anchor.kind === 'round' ? disc : rectangle
    coating.blendAlpha = anchor.kind === 'screen' ? 0.085 : 0.945
    anchor.add(reflector)
  }

  clear(): void {
    if (!this.surface) return
    const { reflector, rectangle, disc } = this.surface
    reflector.removeFromParent()
    reflector.dispose()
    rectangle.dispose()
    disc.dispose()
    this.surface = undefined
  }
}
