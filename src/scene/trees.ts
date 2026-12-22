import {
  BufferGeometry,
  CanvasTexture,
  CatmullRomCurve3,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  RepeatWrapping,
  SRGBColorSpace,
  TubeGeometry,
  Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Random = () => number
const tau = 2 * Math.PI

// A local sequence keeps the view fixed when the model or quality setting changes.
function sequence(seed: number): Random {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// Four translucent sprays share one image. Each has a central twig, smaller shoots
// and individually tilted leaves. UVs below select one of the four quadrants.
function leafMap() {
  const random = sequence(711)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const ctx = canvas.getContext('2d')!
  const greens = ['#627f54', '#879959', '#8ea065', '#588353', '#abc179', '#92b16f', '#6f8b57']
  ctx.fillStyle = 'rgba(106, 136, 57, 0.015)'
  ctx.fillRect(0, 0, 1024, 1024)

  function stroke(x: number, y: number, toX: number, toY: number, width: number) {
    ctx.lineWidth = width
    ctx.strokeStyle = '#626039'
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(toX, toY)
    ctx.stroke()
  }
  for (let tile = 0; tile < 4; tile++) {
    ctx.save()
    ctx.translate((tile % 2) * 512, Math.floor(tile / 2) * 512)
    const xTip = 217 + random() * 77
    stroke(256, 505, xTip, 77, 4.2)
    for (let i = 0; i < 13; i++) {
      const t = i / 14
      const x = 256 + (xTip - 256) * t
      const y = 478 - 373 * t
      const side = i % 2 === 0 ? -1 : 1
      const reach = side * (73 + 94 * Math.sin(Math.PI * t)) * (0.78 + random() * 0.36)
      const rise = (48 + 83 * random()) * (1 - 0.55 * t)
      stroke(x, y, x + reach, y - rise, 1.9)
      // Small, overlapping clusters of leaves seen in the gaps behind each twig.
      ctx.save()
      ctx.translate(x + reach * 0.59, y - rise * 0.76)
      ctx.rotate(Math.atan2(-rise, reach))
      ctx.scale(Math.hypot(reach, rise) * 0.62, 46)
      const fill = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
      fill.addColorStop(0, 'rgba(66,92,53,0.33)')
      fill.addColorStop(0.65, 'rgba(72,97,52,0.16)')
      fill.addColorStop(1, 'rgba(70,96,50,0)')
      ctx.fillStyle = fill
      ctx.fillRect(-1, -1, 2, 2)
      ctx.restore()
      for (let j = 0; j < 24; j++) {
        const at = 0.14 + random() * 0.86
        const angle = (j % 2 === 0 ? 1 : -1) * (0.45 + 1.02 * random())
        const cx = x + at * reach
        const cy = y - at * rise
        const length = 23 + random() * 28
        const width = length * (0.36 + random() * 0.32)
        const offset = random() * 31
        const dx = cx + Math.sin(angle) * offset
        const dy = cy - Math.cos(angle) * offset
        if (dx < 53 || dx > 459 || dy < 67 || dy > 454) continue
        stroke(cx, cy, dx, dy, 1.3)
        ctx.save()
        ctx.translate(dx, dy)
        ctx.rotate(angle + side * (random() - 0.45))
        ctx.fillStyle = greens[Math.floor(random() * greens.length)]
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.bezierCurveTo(-width * 0.57, -length * 0.15, -width * 0.61, -length * 0.52, 0, -length)
        ctx.bezierCurveTo(width * 0.63, -length * 0.52, width * 0.48, -length * 0.18, 0, 0)
        ctx.fill()
        ctx.fillStyle = 'rgba(37, 74, 20, 0.24)'
        ctx.beginPath()
        ctx.moveTo(0, 0)
        ctx.bezierCurveTo(width * 0.43, -length * 0.23, width * 0.5, -length * 0.62, 0, -length)
        ctx.fill()
        ctx.restore()
      }
    }
    ctx.restore()
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  return map
}

function groundShadow() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const ctx = canvas.getContext('2d')!
  const fade = ctx.createRadialGradient(32, 32, 1, 32, 32, 32)
  // Pure black also darkens the evening panorama instead of lighting up the lawn.
  fade.addColorStop(0, 'rgba(0,0,0,0.82)')
  fade.addColorStop(0.46, 'rgba(0,0,0,0.52)')
  fade.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = fade
  ctx.fillRect(0, 0, 64, 64)
  return new Mesh(
    new PlaneGeometry(6.4, 5.1).rotateX(-Math.PI / 2).translate(0.7, 0, -0.23),
    new MeshBasicMaterial({ map: new CanvasTexture(canvas), transparent: true, depthWrite: false }),
  )
}

function barkMap() {
  const random = sequence(184)
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#726553'
  ctx.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 750; i++) {
    const x = random() * 128,
      y = random() * 154 - 26
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(
      x + random() * 5 - 2.5,
      y + 6,
      x + random() * 2.5 - 1.25,
      y + 6 + random() * 23,
    )
    ctx.lineWidth = random() * 2.6
    ctx.strokeStyle = random() > 0.6 ? 'rgba(182,166,132,0.46)' : 'rgba(38,28,19,0.36)'
    ctx.stroke()
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.wrapT = RepeatWrapping
  return map
}

function radial(angle: number, length: number, rise: number) {
  return new Vector3(Math.cos(angle) * length, rise, Math.sin(angle) * length)
}

function tree(
  x: number,
  z: number,
  scale: number,
  spread: number,
  seed: number,
  bark: MeshLambertMaterial,
  leaf: MeshLambertMaterial,
) {
  const random = sequence(seed)
  const branches: BufferGeometry[] = []
  const positions: number[] = []
  const normals: number[] = []
  const colors: number[] = []
  const uvs: number[] = []
  const sprays: { start: number; depth: number }[] = []
  const side = x < 0 ? 1 : -1
  const tint = new Color().setHSL(0.11 + 0.31 * random(), 0.4, 0.78)
  const facing = new Vector3(side, 0, 0)

  // Smooth, tapering limbs. Thin twigs sit deeper in the shade of the crown.
  function stem(points: Vector3[], r: number, tip: number, segments: number, sides: number) {
    const path = new CatmullRomCurve3(points)
    path.arcLengthDivisions = segments * 4
    const shape = new TubeGeometry(path, segments, 0, sides)
    const vertices = shape.getAttribute('position')
    const normal = shape.getAttribute('normal')
    const uv = shape.getAttribute('uv')
    const light = new Float32Array(vertices.count * 3)
    for (let i = 0; i < vertices.count; i++) {
      const radius = r + (tip - r) * uv.getX(i)
      vertices.setXYZ(
        i,
        vertices.getX(i) + normal.getX(i) * radius,
        vertices.getY(i) + normal.getY(i) * radius,
        vertices.getZ(i) + normal.getZ(i) * radius,
      )
      const shade = Math.min(0.85, 0.28 + 7 * radius)
      light.fill(shade, i * 3, i * 3 + 3)
      uv.setXY(i, uv.getY(i), uv.getX(i) * (segments / 3))
    }
    shape.setAttribute('color', new Float32BufferAttribute(light, 3))
    branches.push(shape)
    return path
  }

  function spray(root: Vector3, angle: number, shrub = false) {
    const dir = radial(
      angle,
      0.73 + 0.54 * random(),
      random() * 1.5 + (shrub ? 0.6 : -0.29),
    ).normalize()
    const axis = dir
      .clone()
      .cross(facing)
      .normalize()
      .applyAxisAngle(dir, (random() - 0.5) * 1.6)
    const normal = axis.clone().cross(dir)
    const lightDir = radial(angle, 0.37, 1).normalize()
    const length = (0.72 + random() * 0.71) * (shrub ? 0.53 : 1)
    const tilt = Math.abs(dir.dot(facing))
    const width = (0.285 + random() * 0.17) * length * (1 - 0.33 * tilt)
    const u0 = random() < 0.5 ? 0 : 0.5
    const v0 = random() < 0.5 ? 0 : 0.5
    const height = shrub ? 0.29 : Math.min(1, root.y / 7)
    const openness = Math.min(1, Math.hypot(root.x, root.z) * 0.4)
    const exposure = (0.57 + random() * 0.55) * (0.117 + height * 0.57 + openness * 0.26)
    sprays.push({ start: positions.length / 3, depth: side * (root.x + 0.5 * length * dir.x) })
    // Bend each spray halfway along the shoot to break up flat silhouettes.
    for (const t of [0, 0.5, 1]) {
      const center = root.clone().addScaledVector(dir, t * length)
      if (t === 0.5) center.addScaledVector(normal, 0.095 * length)
      for (const sign of [-1, 1]) {
        const p = center.clone().addScaledVector(axis, sign * width)
        positions.push(p.x, p.y, p.z)
        normals.push(lightDir.x, lightDir.y, lightDir.z)
        const tone = exposure * (0.56 + t * 0.78 + sign * 0.11)
        // The far side of a crown picks up more of the cool sky colour.
        const haze = 0.14 - side * p.x * 0.028
        colors.push(
          tint.r * tone + haze * 0.34,
          tint.g * tone + haze * 0.47,
          tint.b * tone + haze * 1.28,
        )
        uvs.push(u0 + (sign === 1 ? 0.498 : 0.002), v0 + 0.002 + t * 0.496)
      }
    }
  }

  const trunk = [new Vector3()]
  const angle = tau * random()
  for (let i = 1; i <= 9; i++) {
    const a = trunk[i - 1]
    const b = a.clone().add(radial(angle + random() * 1.87, 0.07 + random() * 0.086, 0.664))
    trunk.push(b)
  }
  stem(trunk, 0.169, 0.016, 18, 9)
  for (let i = 0; i < 12; i++) {
    const level = i / 11
    const start = trunk[2 + Math.floor(i * 0.58)]
    const yaw = angle + i * 2.4 + random() * 0.34
    const reach = (1.34 + random() * 0.68) * (1 - level * 0.51) * spread
    const rise = 0.82 + random() * 0.94
    const mid = start.clone().add(radial(yaw + 0.16, reach * 0.42, rise * 0.62))
    const end = start.clone().add(radial(yaw, reach, rise))
    const limb = stem([start, mid, end], 0.065 * (1 - 0.5 * level), 0.012, 5, 6)
    for (let j = 0; j < 5; j++) {
      const a = limb.getPoint(0.5 + j / 8)
      const direction = yaw + (j % 2 ? -1 : 1) * (0.19 + 1.46 * random())
      const b = a
        .clone()
        .add(radial(direction, spread * (0.37 + 0.69 * random()), 0.37 + 0.94 * random()))
      const bend = a
        .clone()
        .lerp(b, 0.5)
        .add(radial(direction + 1.1, 0.069, -0.073))
      const twig = stem([a, bend, b], 0.017, 0.003, 2, 4)
      for (let k = 0; k < 6; k++) {
        const root = twig.getPoint(k / 5)
        spray(root, direction + 2.4 * k + random() * 0.45)
      }
    }
  }
  for (let i = 0; i < 76; i++) {
    const yaw = tau * random()
    spray(radial(yaw, Math.sqrt(random()) * 0.72, 0.03), yaw, true)
  }
  const foliage = new BufferGeometry()
  foliage.setAttribute('position', new Float32BufferAttribute(positions, 3))
  foliage.setAttribute('normal', new Float32BufferAttribute(normals, 3))
  foliage.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  foliage.setAttribute('color', new Float32BufferAttribute(colors, 3))
  // All views originate on the apartment side. Sort once for alpha blending,
  // keeping a single draw per crown and a stable order during camera movement.
  const indices: number[] = []
  for (const { start } of sprays.sort((a, b) => a.depth - b.depth)) {
    for (const i of [start, start + 2]) indices.push(i, i + 1, i + 2, i + 1, i + 3, i + 2)
  }
  foliage.setIndex(indices)
  const group = new Group()
  group.add(new Mesh(mergeGeometries(branches), bark), new Mesh(foliage, leaf))
  group.position.set(x, -3, z)
  group.scale.setScalar(scale)
  return group
}

export function createTrees(): Group {
  const group = new Group()
  const bark = new MeshLambertMaterial({ map: barkMap(), vertexColors: true })
  const shadow = groundShadow()
  const leaf = new MeshLambertMaterial({
    map: leafMap(),
    vertexColors: true,
    side: DoubleSide,
    // Keep partial coverage on small leaves even without MSAA.
    alphaTest: 0.065,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
  })
  for (const [x, z, h, spread, seed] of [
    [-9.4, -3.3, 1.03, 1.1, 803],
    [-7.7, 2.28, 0.7, 0.99, 174],
    [-11.3, 6.85, 0.91, 0.97, 773],
    [-7.15, 12.25, 0.82, 1.1, 37],
    [20.72, 0.21, 0.92, 1.03, 155],
    [22.94, 5.72, 0.83, 1.2, 772],
  ])
    group.add(tree(x, z, h, spread, seed, bark, leaf).add(shadow.clone()))
  return group
}
