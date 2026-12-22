import {
  CircleGeometry,
  ExtrudeGeometry,
  LatheGeometry,
  Path,
  PlaneGeometry,
  RingGeometry,
  Shape,
  Vector2,
} from 'three'
import { faucet } from './kitchen'
import { ceramic, fabric, glass, light, metal, oak, sides, stone, tau } from './model'
import type { Model, Triple } from './model'

const steel = metal('#504d49')
const china = '#f7f6f0'
const front: Triple = [Math.PI / 2, 0, 0]

function bottle(b: Model, [x, y, z]: Triple, color: string, height: number) {
  b.cylinder(color, [x, y + height / 2, z], 0.029, height, 0.031, undefined, 14)
  b.cylinder('#514337', [x, y + height + 0.013, z], 0.015, 0.026, 0.015, undefined, 10)
  b.cylinder('#eee8d7', [x, y + height / 2, z], 0.031, 0.063, 0.031, undefined, 14)
}

function lathe(profile: [number, number][]) {
  return new LatheGeometry(
    profile.map(([radius, height]) => new Vector2(radius, height)),
    32,
  )
}

export function vanity(b: Model) {
  const { w, d, h } = b
  const top = 0.778
  b.shadow(w + 0.17, d + 0.07, 0.215)
  b.box(oak(), [0, 0.481, -0.011], [w - 0.016, 0.564, d - 0.029], 0.008)
  for (const i of sides) {
    b.box(
      oak(b.tint('#ffffff')),
      [0, 0.482 + i * 0.14, d / 2 - 0.017],
      [w - 0.026, 0.269, 0.025],
      0.005,
    )
  }
  b.box(stone(), [0, top - 0.015, 0], [w, 0.03, d], 0.006)
  const bowl = lathe([
    [0, 0],
    [0.074, 0],
    [0.121, 0.024],
    [0.153, 0.065],
    [0.155, 0.113],
    [0.146, 0.113],
    [0.136, 0.072],
    [0.099, 0.037],
    [0.051, 0.023],
    [0, 0.023],
  ])
  b.add(bowl.scale(1.36, 1, 1), ceramic(china), [0, top, 0.035])
  b.cylinder(steel, [0, top + 0.025, 0.035], 0.018, 0.004)
  faucet(b, [0, top, -0.147], 0.245)
  bottle(b, [w / 2 - 0.062, top, -0.103], '#b79e7c', 0.148)
  if (h < 1.4) return
  const y = h - w / 2 + 0.024
  b.cylinder(light, [0, y, -d / 2 + 0.016], w / 2 - 0.019, 0.025, w / 2 - 0.019, front, 36)
  const diameter = w - 0.056
  b.reflective('round', '#c5ccca', [0, y, -d / 2 + 0.033], [diameter, diameter, 0.018])
}

export function toilet(b: Model) {
  const { w, d, h } = b
  const porcelain = ceramic(b.tint(china))
  b.shadow(w + 0.144, d + 0.051, 0.226)
  b.box(stone(), [0, h / 2, -d / 2 + 0.062], [w, h, 0.124], 0.012)
  b.box(steel, [0, 0.875, -d / 2 + 0.128], [0.212, 0.142, 0.011], 0.005)
  for (const side of sides) {
    b.cylinder(
      metal('#8b877f'),
      [side * 0.043, 0.88, -d / 2 + 0.137],
      side === 1 ? 0.023 : 0.039,
      0.011,
      0.027,
      front,
    )
  }
  b.box(porcelain, [0, 0.282, -0.066], [w - 0.05, 0.233, 0.277], 0.052)
  b.oval(porcelain, [0, 0.281, 0.105], [w - 0.016, 0.296, 0.412], undefined, 24)
  b.oval('#c2bdb4', [0, 0.407, 0.076], [w - 0.012, 0.042, 0.502], undefined, 24)
  b.oval(porcelain, [0, 0.424, 0.076], [w - 0.006, 0.059, 0.509], undefined, 24)
}

function sprayPlate(b: Model, center: Triple, tilt: Triple, radius: number, rings: number) {
  b.add(new CircleGeometry(radius, 32), '#989792', center, tilt)
  for (let ring = 1; ring <= rings; ring++) {
    const r = (radius * ring) / (rings + 0.5)
    for (let i = 0; i < ring * 7; i++) {
      const a = (i * tau) / (ring * 7)
      const nozzle = new CircleGeometry(radius * 0.024, 5)
      b.add(nozzle.translate(r * Math.cos(a), r * Math.sin(a), 0.001), '#423f3c', center, tilt)
    }
  }
}

function showerSystem(b: Model) {
  const trim = metal('#a5a39e')
  const wall = -b.d / 2
  b.rod(steel, [-0.101, 0.922, -0.345], [0.101, 0.922, -0.345], 0.022)
  for (const side of sides) {
    const x = side * 0.075
    b.cylinder(steel, [x, 0.922, wall + 0.005], 0.038, 0.01, 0.038, front, 14)
    b.rod(steel, [x, 0.922, wall], [x, 0.922, -0.345], 0.014)
    b.rod(trim, [side * 0.097, 0.922, -0.345], [side * 0.104, 0.922, -0.345], 0.021)
    b.cylinder(steel, [side * 0.123, 0.922, -0.345], 0.023, 0.04, 0.023, [0, 0, Math.PI / 2], 14)
    b.box(side === 1 ? '#98bdce' : '#d57b65', [side * 0.117, 0.945, -0.345], [0.015, 0.002, 0.005])
  }
  if (b.h < 1.99) return
  b.rod(steel, [0, 1.878, wall], [0, 1.878, -0.345], 0.012)
  b.line(
    steel,
    [
      [0, 0.931, -0.345],
      [0, 1.945, -0.345],
      [0, 2.031, -0.332],
      [0, 2.051, -0.181],
      [0, 2.027, -0.072],
    ],
    0.012,
  )
  b.cylinder(steel, [0, 2.021, -0.072], 0.135, 0.022, 0.135, undefined, 32)
  sprayPlate(b, [0, 2.009, -0.072], front, 0.126, 3)

  const x = 0.164
  const wand: Triple = [x, 1.367, -0.249]
  b.rod(steel, [0, 1.445, -0.345], [x, 1.445, -0.275], 0.015)
  b.rod(steel, wand, [x, 1.585, -0.321], 0.017, 0.013)
  b.cylinder(steel, [x, 1.598, -0.3], 0.049, 0.035, 0.036, [Math.PI / 2 + 0.43, 0, 0])
  sprayPlate(b, [x, 1.59, -0.283], [0.43, 0, 0], 0.043, 2)
  b.line(
    trim,
    [
      [-0.047, 0.916, -0.345],
      [-0.077, 0.753, -0.305],
      [-0.068, 0.593, -0.267],
      [-0.026, 0.482, -0.227],
      [0.033, 0.431, -0.205],
      [0.099, 0.414, -0.193],
      [0.165, 0.431, -0.185],
      [0.226, 0.482, -0.178],
      [0.271, 0.605, -0.173],
      [0.269, 0.866, -0.172],
      [0.216, 1.153, -0.195],
      wand,
    ],
    0.007,
  )
}

export function shower(b: Model) {
  const { w, d, h } = b
  const tray = b.tint('#e2ddd6')
  b.box(tray, [0, 0.039, 0], [w, 0.078, d], 0.015)
  b.box(steel, [0, 0.079, -0.337], [0.54, 0.005, 0.049])
  b.box(glass, [w / 2 - 0.011, h / 2, 0], [0.012, h, d])
  b.box(glass, [0.01, h / 2, d / 2 - 0.015], [w - 0.036, h, 0.01])
  const edge = w / 2 - 0.011
  for (const side of sides) {
    b.box(steel, [edge, h / 2, side * (d / 2 - 0.011)], [0.022, h, 0.022])
  }
  b.box(steel, [edge, h - 0.008, 0], [0.022, 0.016, d])
  b.box(steel, [0, h - 0.008, d / 2 - 0.013], [w, 0.016, 0.018])
  showerSystem(b)
  if (h < 1.99) return
  const handle = -w / 2 + 0.064
  b.rod(steel, [handle, 0.873, d / 2 - 0.056], [handle, 1.275, d / 2 - 0.056], 0.012)
  for (const y of [0.909, 1.239])
    b.rod(steel, [handle, y, d / 2 - 0.056], [handle, y, d / 2 - 0.006], 0.01)
  b.box(steel, [-0.347, 1.182, -0.187], [0.122, 0.014, 0.382])
  for (const [i, color] of ['#945d33', '#879c91', '#b79271'].entries())
    bottle(b, [-0.347, 1.189, -0.29 + i * 0.108], color, 0.18 - i * 0.025)
}

function roundedPath<T extends Path>(path: T, w: number, d: number, r: number) {
  const x = w / 2
  const z = d / 2
  path.moveTo(-x + r, -z)
  path.lineTo(x - r, -z)
  path.quadraticCurveTo(x, -z, x, -z + r)
  path.lineTo(x, z - r)
  path.quadraticCurveTo(x, z, x - r, z)
  path.lineTo(-x + r, z)
  path.quadraticCurveTo(-x, z, -x, z - r)
  path.lineTo(-x, -z + r)
  path.quadraticCurveTo(-x, -z, -x + r, -z)
  path.closePath()
  return path
}

export function bath(b: Model) {
  const { w, d, h } = b
  const finish = ceramic(b.tint(china))
  b.shadow(w + 0.14, d + 0.112)
  const rim = roundedPath(new Shape(), w - 0.013, d - 0.013, 0.077)
  rim.holes.push(roundedPath(new Path(), w - 0.211, d - 0.13, 0.167))
  const basin = new ExtrudeGeometry(rim, {
    depth: h - 0.064,
    curveSegments: 6,
    bevelSize: 0.006,
    bevelThickness: 0.006,
    bevelSegments: 2,
  })
  b.add(basin.rotateX(-Math.PI / 2), finish, [0, 0.055, 0])
  b.box(finish, [0, 0.111, 0], [w - 0.068, 0.16, d - 0.065], 0.039)
  b.cylinder(steel, [-0.53, 0.195, 0], 0.035, 0.008)
  b.box(steel, [-0.767, h + 0.032, 0], [0.057, 0.064, 0.228], 0.011)
  b.box(steel, [-0.706, h + 0.075, 0], [0.202, 0.034, 0.052], 0.008)
  b.box(oak(), [0.398, h + 0.013, 0], [0.204, 0.026, d - 0.032], 0.009)
  bottle(b, [0.398, h + 0.026, -0.21], '#b8966a', 0.149)
  b.cylinder('#e8ceb0', [0.398, h + 0.071, 0.052], 0.043, 0.089)
}

function porthole(b: Model, y: number, z: number) {
  const center: Triple = [0, y, z]
  // Profiles run from the outer bezel to the recessed drum along the front axis.
  const bezel = lathe([
    [0.219, -0.003],
    [0.224, 0.01],
    [0.224, 0.034],
    [0.213, 0.045],
    [0.175, 0.045],
    [0.162, 0.03],
    [0.162, 0.005],
  ])
  b.add(bezel, metal('#43464a'), center, front)
  b.add(new RingGeometry(0.21, 0.214, 32), metal('#bebdb7'), [0, y, z + 0.0455])
  const drum = lathe([
    [0.165, 0.016],
    [0.148, -0.017],
    [0.164, -0.041],
    [0.164, -0.133],
    [0.142, -0.152],
    [0.068, -0.152],
    [0.049, -0.134],
    [0, -0.134],
  ])
  b.add(drum, metal('#838b93'), center, front)
  for (let i = 0; i < 18; i++) {
    const angle = (i * tau) / 18
    const x = Math.sin(angle)
    const dy = Math.cos(angle)
    b.add(new CircleGeometry(0.006, 6), '#282e33', [0.115 * x, y + 0.115 * dy, z - 0.151])
    if (i % 6 === 0)
      b.box(metal('#9a9ea1'), [0.151 * x, y + 0.151 * dy, z - 0.089], [0.028, 0.028, 0.105], 0, [
        0,
        0,
        -angle,
      ])
  }
  const lens = lathe([
    [0.163, 0.026],
    [0.139, 0.029],
    [0.108, 0.012],
    [0, -0.012],
  ])
  b.add(lens, glass, center, front)
}

function controlPanel(b: Model, y: number, z: number, dryer: boolean) {
  const trim = metal('#c5c4bf')
  b.box('#797a7a', [-0.188, y, z + 0.001], [0.206, 0.106, 0.002])
  b.box(trim, [-0.188, y + 0.006, z + 0.005], [0.2, 0.088, 0.007])
  b.box('#24272a', [0.116, y, z + 0.003], [0.35, 0.11, 0.006])
  b.cylinder(trim, [0.015, y, z + 0.021], 0.036, 0.03, 0.039, front, 24)
  b.add(new CircleGeometry(0.032, 24), steel, [0.015, y, z + 0.037])
  b.add(new PlaneGeometry(0.003, 0.013), china, [0.015, y + 0.023, z + 0.038])
  for (let i = -5; i <= 5; i++) {
    const a = (i * Math.PI) / 7
    b.add(
      new PlaneGeometry(0.002, 0.005),
      china,
      [0.015 + 0.046 * Math.sin(a), y + 0.046 * Math.cos(a), z + 0.007],
      [0, 0, -a],
    )
  }

  // Seven-segment display. The first three segments are horizontal.
  const digits = dryer ? [0, 4, 5] : [1, 2, 0]
  const strokes = ['023456', '56', '01245', '01256', '1356', '01236']
  const segments = [
    [0, 1],
    [0, 0],
    [0, -1],
    [-0.5, 0.5],
    [-0.5, -0.5],
    [0.5, 0.5],
    [0.5, -0.5],
  ]
  const led = '#b7ebec'
  for (const [i, digit] of digits.entries()) {
    const x = [0.107, 0.145, 0.171][i]
    for (const segment of strokes[digit]) {
      const [dx, dy] = segments[+segment]
      const line = dx ? new PlaneGeometry(0.003, 0.017) : new PlaneGeometry(0.017, 0.003)
      b.add(line, led, [x + dx * 0.02, y + dy * 0.02, z + 0.007])
    }
  }
  for (const side of sides) {
    b.add(new CircleGeometry(0.002, 6), led, [0.126, y + side * 0.008, z + 0.007])
    b.add(new RingGeometry(0.01, 0.012, 16), china, [0.248, y + side * 0.023, z + 0.007])
  }
}

export function laundry(b: Model) {
  const { w, d, h } = b
  const body = ceramic(b.tint('#eeeae5'))
  b.shadow(w + 0.129, d + 0.132)
  for (const side of sides) {
    b.box(oak(), [side * (w / 2 - 0.011), h / 2, -0.017], [0.022, h, d - 0.034])
  }
  const count = h > 1.76 ? 2 : 1
  const z = d / 2 - 0.048
  const casing = roundedPath(new Shape(), w - 0.05, 0.854, 0.015)
  const opening = new Path()
  opening.absarc(0, -0.036, 0.17, 0, tau, true)
  casing.holes.push(opening)
  for (let i = 0; i < count; i++) {
    const y = i * 0.868 + 0.441
    const shell = new ExtrudeGeometry(casing, {
      depth: d - 0.048,
      bevelEnabled: false,
      curveSegments: 12,
    })
    b.add(shell, body, [0, y, -d / 2])
    b.box(body, [0, y, -d / 2 + 0.008], [0.36, 0.48, 0.01])
    controlPanel(b, y + 0.331, z, i === 1)
    porthole(b, y - 0.036, z)
    if (i === 0) b.add(new RingGeometry(0.047, 0.049, 24), steel, [0.212, y - 0.346, z + 0.001])
    else
      for (let j = 0; j < 6; j++)
        b.add(new PlaneGeometry(0.25, 0.005), steel, [-0.129, y - 0.376 + j * 0.012, z + 0.001])
  }
  b.box(oak(), [0, h - 0.022, 0], [w, 0.044, d])
  if (count === 1) return
  b.box(oak(), [0, 1.752, 0], [w, 0.029, d])
  for (let i = 0; i < 3; i++) {
    b.box(
      fabric(i === 1 ? '#9fa79a' : '#efe1cd'),
      [0.046, 1.817 + i * 0.096, 0],
      [0.413, 0.096, 0.363],
      0.039,
    )
  }
}
