import {
  BackSide,
  SphereGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  EquirectangularReflectionMapping,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MirroredRepeatWrapping,
  type Group,
  PCFShadowMap,
  PlaneGeometry,
  PointLight,
  ShadowMaterial,
  SpotLight,
  SRGBColorSpace,
  ImageLoader,
  type Scene,
  type WebGLRenderer,
} from 'three'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { assetURL } from '../assets'
import { roomAt, rooms, walls } from '../apartment/plan'
import { ceilingSpots } from '../apartment/fixtures'
import { heights } from '../apartment/types'
import { strip } from '../apartment/parts'
import { createTrees } from './trees'
import type { Mode } from './cameras'
import type { Quality } from './materials'

// A soft studio contact shadow follows the real outline, including the recess between rooms.
function studioShadow() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(0.05, 0, 0, 0.05, 200, 250)
  ctx.beginPath()
  for (const [l, t, r, b] of [...rooms.flatMap((r) => r.rects), ...walls.map((w) => strip(w))]) {
    ctx.rect(l, t, r - l, b - t)
  }
  for (const [blur, alpha, offset] of [
    [48, 0.2, 15],
    [13, 0.22, 6],
    [4, 0.2, 1],
  ]) {
    ctx.shadowColor = 'rgba(30,26,20,' + alpha + ')'
    ctx.shadowBlur = blur
    ctx.shadowOffsetY = offset
    ctx.fill()
  }
  const map = new CanvasTexture(canvas)
  const mesh = new Mesh(
    new PlaneGeometry(20.48, 20.48),
    new MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
  )
  mesh.position.set(6.24, -0.149, 5.24)
  mesh.rotation.x = -Math.PI / 2
  return mesh
}

export class Lighting {
  private sky = new HemisphereLight(0xfff8f2, 0xe5ded7)
  private sun = new DirectionalLight()
  private lamps: { light: SpotLight; interior: boolean; mobileScale: number }[] = []
  private accents: PointLight[] = []
  private shadow = studioShadow()
  private stage = new Mesh(
    new PlaneGeometry(46, 46),
    new ShadowMaterial({ color: 0x25211e, opacity: 0.13, depthWrite: false }),
  )
  private trees?: Group
  private gardenSize = 0
  private garden?: Mesh<SphereGeometry, MeshBasicMaterial>
  private scene: Scene
  private renderer: WebGLRenderer
  private redraw: () => void

  constructor(scene: Scene, renderer: WebGLRenderer, redraw: () => void) {
    this.scene = scene
    this.renderer = renderer
    this.redraw = redraw
    const sun = this.sun
    sun.castShadow = true
    Object.assign(sun.shadow.camera, {
      left: -10,
      right: 10,
      top: 10,
      bottom: -10,
      near: 0.5,
      far: 45,
    })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.bias = -0.00016
    sun.shadow.normalBias = 0.011
    sun.target.position.set(6, 0, 5)
    this.stage.position.set(6, -0.15, 5)
    this.stage.rotation.x = -Math.PI / 2
    this.stage.receiveShadow = true
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = PCFShadowMap
    renderer.shadowMap.autoUpdate = false
    for (const [x, z, mobileScale = 1] of ceilingSpots) {
      const id = roomAt(x, z)!.id
      const interior = ['bath', 'shower', 'laundry', 'hall', 'entry'].includes(id)
      const light = new SpotLight(0xffe1ba, 0, 4.1, 1.34, 0.73, 2)
      light.position.set(x / 1000, heights.ceiling / 1000 - 0.052, z / 1000)
      light.target.position.set(x / 1000, 0, z / 1000)
      scene.add(light, light.target)
      this.lamps.push({ light, interior, mobileScale })
    }
    scene.add(sun, sun.target, this.sky, this.stage, this.shadow)
    new HDRLoader().load(assetURL('textures/residential_garden_1k.hdr'), (texture) => {
      texture.mapping = EquirectangularReflectionMapping
      scene.environment = texture
      redraw()
    })
  }

  private courtyard(quality: Quality) {
    if (!this.garden) {
      this.trees = createTrees()
      // Place the floor of the apartment one storey above the yard.
      this.garden = new Mesh(
        new SphereGeometry(24, 80, 44),
        new MeshBasicMaterial({
          color: 0xffffff,
          side: BackSide,
          depthWrite: false,
        }),
      )
      this.garden.position.set(6, -2.6, 5)
      this.garden.rotation.y = -1.6
      this.garden.renderOrder = 100
      this.scene.add(this.trees, this.garden)
    }
    const material = this.garden.material
    const width = Math.min(
      this.renderer.capabilities.maxTextureSize,
      quality === 'mobile' ? 2048 : 4096,
    )
    if (width !== this.gardenSize) {
      this.gardenSize = width
      new ImageLoader().load(assetURL('textures/residential_garden.jpg'), (image) => {
        if (this.gardenSize !== width) return
        // Limit the GPU footprint of the 8K source before the first upload.
        const buffer = document.createElement('canvas')
        buffer.width = width
        buffer.height = width / 2
        buffer.getContext('2d')!.drawImage(image, 0, 0, width, width / 2)
        const texture = new CanvasTexture(buffer)
        texture.colorSpace = SRGBColorSpace
        texture.wrapS = MirroredRepeatWrapping
        texture.offset.x = -0.5
        material.map?.dispose()
        material.map = texture
        material.needsUpdate = true
        this.redraw()
      })
    }
    return material
  }

  // Anchor warm light to each actual bulb, even when the furniture has moved.
  private localLamps(items: Group, active: boolean, quality: Quality) {
    for (const light of this.accents) light.removeFromParent()
    this.accents = []
    if (!active || quality === 'mobile') return
    items.traverse((mesh) => {
      if (!(mesh instanceof Mesh) || mesh.material.name !== 'furniture-light') return
      const kind = mesh.parent?.userData.kind
      if (kind === 'vanity') return
      const geometry = mesh.geometry
      if (!geometry.boundingBox) geometry.computeBoundingBox()
      const bounds = geometry.boundingBox!
      const width = bounds.max.x - bounds.min.x
      const strip = kind === 'kitchen'
      const pendant = kind === 'pendant'
      for (const fraction of strip ? [-0.33, 0, 0.33] : [0]) {
        if (this.accents.length >= 10) break
        const light = new PointLight(
          0xffcb8c,
          strip ? 0.57 : pendant ? 1.25 : 0.28,
          pendant ? 2.1 : 1.3,
        )
        bounds.getCenter(light.position)
        light.position.x += width * fraction
        light.position.y -= strip ? 0.085 : 0.05
        mesh.add(light)
        this.accents.push(light)
      }
    })
  }

  set(mode: Mode, night: boolean, quality: Quality, items: Group) {
    const cut = mode === 'cut',
      walk = mode === 'walk',
      plan = mode === 'plan'
    const size = { mobile: 1024, standard: 2048, high: 4096 }[quality]
    this.sun.shadow.radius = walk ? Math.max(1, size / 1800) : 3
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.setScalar(size)
      this.sun.shadow.map?.dispose()
      this.sun.shadow.map = null
    }
    this.renderer.shadowMap.enabled = !plan
    this.renderer.shadowMap.needsUpdate = true
    this.stage.visible = cut
    this.shadow.visible = cut
    if (walk)
      this.courtyard(quality).color.copy(night ? new Color(0x6478ac) : new Color(3.1, 3.28, 3.5))
    if (this.garden) this.garden.visible = walk
    if (this.trees) this.trees.visible = walk
    // A low oblique sun reaches the furniture through the west windows. The
    // ceiling receives a warmer bounce from the oak than the skylight above.
    const daylight = walk && !night
    this.renderer.toneMappingExposure = daylight ? 1.06 : 1
    this.scene.environmentIntensity = plan ? 0 : night ? 0.17 : walk ? 0.23 : 0.4
    this.sky.color.set(night ? 0xc6d6ff : walk ? 0xe2efff : 0xfffbf5)
    this.sky.groundColor.set(night ? 0xe4c9b3 : walk ? 0xffead6 : 0xe5e7ee)
    this.sky.intensity = plan ? 3.4 : night ? 1.08 : walk ? 0.64 : 1.78
    this.sun.color.set(night ? 0xadc9fa : walk ? 0xffe6c9 : 0xfff3e3)
    this.sun.position.set(-7, walk ? 7.4 : 21, walk ? 9.8 : 1)
    this.sun.intensity = plan ? 0 : night ? 0.64 : walk ? 8.25 : 1.65
    if (quality === 'mobile' && !plan) this.sky.intensity *= night ? 1.095 : 1.02
    for (const { light, interior, mobileScale } of this.lamps) {
      const scale = quality === 'mobile' ? mobileScale : 1
      light.visible = scale > 0 && !plan && (night || (walk && interior))
      light.color.set(night ? 0xffd39f : 0xffe6c5)
      light.intensity = scale * (interior ? 5.4 : 4.25)
    }
    this.localLamps(items, walk && night, quality)
  }
}
