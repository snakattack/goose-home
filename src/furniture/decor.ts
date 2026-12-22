import {
  CircleGeometry,
  Color,
  IcosahedronGeometry,
  RingGeometry,
  Shape,
  ShapeGeometry,
} from 'three'
import { boucle, ceramic, fabric, light, metal, oak, sides, stone, surface, tau } from './model'
import type { Model, Paint, Triple } from './model'

const foliage = ['#5c8849', '#879c59', '#7f9c54', '#548053', '#97b466']

// A folded blade follows a drooping centre line. All plants are deterministic,
// so saving and reopening the same room doesn't change their silhouettes.
function leaf(
  b: Model,
  at: Triple,
  angle: number,
  reach: number,
  rise: number,
  width: number,
  color: string,
) {
  const large = width > 0.036
  const length = Math.hypot(reach, rise)
  const plane = surface(large ? 6 : 4, large ? 10 : 6, (u, t) => {
    const cross = u * 2 - 1
    const full = Math.sin(Math.PI * t) ** 0.67
    const blade = width * full * (1.15 - 0.3 * t)
    const rib = 1 - Math.abs(cross)
    const wave = Math.sin(17 * t + angle) * 0.095
    const twist = 0.56 * Math.sin(4 * t + angle * 0.84)
    const curve = blade * (0.43 * rib + twist * cross + wave * cross * cross)
    const arch = 0.59 * reach * Math.sin(Math.PI * t)
    const x = blade * (cross + wave * 0.57 + 0.16 * Math.sin(angle + t))
    const y = rise * t + arch + (curve * reach) / length
    const z = reach * t - (curve * rise) / length
    return [x, y, z, u, large ? t : 0.5 * t, 0.72 + 0.38 * t + 0.4 * rib + 0.15 * wave]
  })
  b.add(plane, { finish: 'leaf', color }, at, [0, angle, 0])
}

export function plantInPot(b: Model, [x, y, z]: Triple, h: number, pot: Paint = '#d7c6af') {
  const r = h * 0.133
  const rim = 0.248 * h
  if (y > 0) b.shadow(r * 3, r * 3, 0.22, x, z, y + 0.002)
  b.vessel(
    pot,
    [x, y, z],
    [
      [0, 0],
      [r * 0.78, 0],
      [r * 0.88, 0.012 * h],
      [r, rim * 0.95],
      [r * 0.98, rim],
      [r * 0.925, rim],
      [r * 0.92, rim * 0.8],
    ],
  )
  const soil = y + rim * 0.9
  const tall = h > 0.5
  const earth = surface(20, tall ? 5 : 1, (u, v) => {
    const dx = Math.cos(u * tau) * v
    const dz = Math.sin(u * tau) * v
    const clump = Math.cos(14 * dx + 21 * dz) * Math.sin(37 * dx - 24 * dz)
    return [r * dx * 0.945, h * 0.004 * clump, r * dz * 0.945, dx, dz, 0.93 + 0.37 * clump]
  })
  b.add(earth, '#4c3d2d', [x, soil, z])
  if (tall) {
    // Small clay pebbles break the flat surface of the soil.
    for (let i = 1; i <= 18; i++) {
      const radius = r * 0.86 * Math.sqrt(i / 18)
      const dx = radius * Math.cos(i * 2.4)
      const dz = radius * Math.sin(i * 2.4)
      b.add(new IcosahedronGeometry(0.009).scale(1, 0.7, 0.8), i % 3 ? '#725442' : '#99806a', [
        x + dx,
        soil + 0.003,
        z + dz,
      ])
    }
  }
  const count = tall ? 16 : 10
  const span = Math.min(h, 0.65)
  for (let i = 0; i < count; i++) {
    const angle = i * 2.4 + (b.seed % 13)
    const tier = i / (count - 1)
    const spread = span * (0.141 - 0.07 * tier)
    const sin = Math.sin(angle)
    const cos = Math.cos(angle)
    const root: Triple = [x + sin * r * 0.09, soil, z + cos * r * 0.09]
    const anchor: Triple = [
      x + sin * spread,
      y + h * (0.324 + 0.317 * tier + 0.044 * (1 - tier) * Math.sin(i * 3.7)),
      z + cos * spread,
    ]
    b.rod(i % 2 ? '#7f9150' : '#536937', root, anchor, h * 0.0023, h * 0.0044)
    leaf(
      b,
      anchor,
      angle + 0.36 * Math.cos(i),
      span * (0.17 + 0.028 * tier),
      h * (0.018 + 0.338 * tier + 0.046 * Math.cos(2 * i) * (1 - tier)),
      h * (0.048 + 0.011 * Math.sin(2.7 * i)),
      foliage[i % foliage.length],
    )
  }
}

export function plant(b: Model) {
  b.shadow(b.w * 1.3, b.d * 1.3, 0.38)
  plantInPot(b, [0, 0, 0], b.h, stone(b.tint('#cfb99e')))
}

export function bouquet(b: Model, [x, y, z]: Triple) {
  b.shadow(0.224, 0.224, 0.31, x, z, y + 0.002)
  b.vessel(
    ceramic('#e8d7bf'),
    [x, y, z],
    [
      [0, 0],
      [0.052, 0],
      [0.053, 0.008],
      [0.071, 0.024],
      [0.084, 0.057],
      [0.087, 0.087],
      [0.081, 0.121],
      [0.066, 0.147],
      [0.038, 0.171],
      [0.031, 0.19],
      [0.032, 0.215],
      [0.026, 0.215],
      [0.025, 0.183],
    ],
  )
  b.cylinder('#534338', [x, y + 0.184, z], 0.026, 0.004)
  const sage = ['#839777', '#99a877', '#68836b', '#617958', '#acb986']
  for (let i = 0; i < 5; i++) {
    const angle = 2.4 * i + (b.seed % 9)
    const reach = 0.117 - 0.014 * i
    const stem: Triple[] = [[x, y + 0.185, z]]
    for (let j = 0; j < 5; j++) {
      const u = 0.28 + j * 0.18
      const drift = angle + 0.34 * Math.sin(i + 3 * u)
      const r = reach * u ** 1.35
      const node: Triple = [
        x + Math.sin(drift) * r,
        y + 0.193 + (0.187 + 0.037 * i) * u,
        z + Math.cos(drift) * r,
      ]
      stem.push(node)
      const tip = j === 4
      leaf(
        b,
        node,
        tip ? drift : drift + Math.cos(j * 3) * 1.31,
        tip ? 0.031 : 0.063 - j * 0.004,
        tip ? 0.051 : 0.017 + 0.021 * Math.sin(i + 3 * j),
        0.028 - j * 0.002,
        sage[(i + j) % sage.length],
      )
    }
    b.line('#665f3d', stem, 0.0023)
  }
}

export function books(b: Model, [x, y, z]: Triple, color = '#a86c4b') {
  b.shadow(0.317, 0.231, 0.26, x, z, y + 0.002)
  b.box('#6d665d', [x, y + 0.014, z], [0.24, 0.028, 0.174], 0.002)
  b.box('#f7e9d3', [x, y + 0.014, z + 0.003], [0.236, 0.021, 0.171])
  b.box(color, [x, y + 0.039, z], [0.204, 0.022, 0.15], 0.002, [0, 0.1, 0])
  b.box('#fcf4e3', [x, y + 0.039, z + 0.003], [0.2, 0.016, 0.147], 0, [0, 0.1, 0])
}

export function mug(b: Model, [x, y, z]: Triple, color = '#eee4d7') {
  b.shadow(0.123, 0.12, 0.255, x, z, y + 0.002)
  b.vessel(
    ceramic(color),
    [x, y, z],
    [
      [0, 0],
      [0.033, 0],
      [0.038, 0.006],
      [0.043, 0.088],
      [0.039, 0.088],
      [0.035, 0.01],
      [0, 0.01],
    ],
    16,
  )
  b.line(
    ceramic(color),
    [
      [x + 0.038, y + 0.072, z],
      [x + 0.065, y + 0.065, z],
      [x + 0.064, y + 0.035, z],
      [x + 0.038, y + 0.025, z],
    ],
    0.006,
  )
  b.cylinder('#563522', [x, y + 0.074, z], 0.038, 0.002)
}

export function rug(b: Model) {
  const { w, d, h } = b
  const linen = boucle(b.tint('#d7c5ac'))
  const length = w / 2 - 0.036
  b.box(linen, [0, h / 2 - 0.001, 0], [2 * length, h - 0.002, d], 0.005)
  // Border bands are woven into the pile, changing density at the binding.
  const edging = [0, 0.008, 0.016, 0.04, 0.049, 0.058, 0.077, 0.102, 0.11, 0.12, 0.18, 0.42]
  const tone = [0.67, 0.75, 0.98, 1.12, 0.69, 0.77, 1.18, 1.12, 0.74, 1, 1, 1]
  const steps = 2 * edging.length - 1
  const pile = surface(steps, steps, (u, v) => {
    const i = Math.round(Math.min(u, 1 - u) * steps)
    const j = Math.round(Math.min(v, 1 - v) * steps)
    const x = Math.sign(u - 0.5) * (length - edging[i])
    const z = Math.sign(v - 0.5) * (edging[j] - d / 2)
    const value = tone[Math.min(i, j)]
    return [x, h + 0.002 * (value - 1), z, x, z, value]
  })
  b.add(pile, linen, [0, 0, 0])
  for (const sign of sides) {
    const strands = 216
    const fringe = surface(strands, 1, (u, v) => {
      const strand = Math.round(u * strands)
      const gap = strand % 3 === 0
      const drift = Math.sin(184 * u)
      const len = gap ? 0.008 : 0.029 + 0.006 * drift
      const x = sign * (length - 0.003 + (1 - v) * len)
      const z = (u - 0.5) * (d - 0.018) + (1 - v) * drift * 0.004
      return [x, 0.004 + v * 0.008, z, x, z, gap ? 0.67 : 1.35]
    })
    b.add(fringe, linen, [0, 0, 0])
  }
}

function curtainTrack(b: Model, cloth: Paint, sheer: boolean) {
  const { w, h } = b
  const track = sheer ? -0.024 : 0.034
  const span = sheer ? 0.296 : 0.251
  const start = w / 2 - (sheer ? 0.179 : 0.008)
  const folds = sheer ? 4 : 5
  const depth = sheer ? 0.013 : 0.029
  const bottom = sheer ? 0.037 : 0.013
  // Pack a few rows around the two folded hems instead of subdividing the entire cloth.
  const rows = [0, 0.016, 0.019, 0.022, 0.095, 0.22, 0.38, 0.54, 0.71, 0.86, 0.954, 0.957, 0.96, 1]
  b.box('#e6ded0', [0, h - 0.013, track], [w, 0.026, 0.029])
  b.box('#847a6a', [0, h - 0.026, track], [w - 0.018, 0.002, 0.012])
  for (const side of sides) {
    const phase = (b.seed % 13) + side * 0.97
    for (let i = 0; i <= folds; i++) {
      const x = side * (start - (span * i) / folds)
      b.box('#bfb09b', [x, h - 0.041, track], [0.012, 0.034, 0.01])
    }
    const width = folds * (sheer ? 6 : 8)
    const drape = surface(width, rows.length - 1, (u, v) => {
      const i = Math.round(v * (rows.length - 1))
      const t = rows[i]
      const sway = Math.sin(t * 4 + phase + u * 3)
      const release =
        (1 - t) * (0.088 + 0.024 * Math.cos(phase) + 0.036 * sway) + 0.019 * Math.sin(t * tau)
      const wave = u * tau * folds + (1 - t) * (1.12 * Math.sin(u * 11 + phase) + 1.49 * sway)
      const fold = Math.sin(wave)
      const x = side * (start - u * (span + release))
      const y = bottom + t * (h - bottom - 0.055) + (1 - t) * 0.006 * Math.cos(wave)
      const z = track + depth * (fold + (1 - t) * 0.11 * sway)
      const seam = i === 2 || i === rows.length - 3 || u === 1
      const shade = (0.95 + 0.24 * fold - 0.12 * (t ** 8 + (1 - t) ** 9)) * (seam ? 0.73 : 1)
      const opacity = sheer ? (seam ? 0.69 : 0.44 + 0.16 * Math.cos(wave) + 0.07 * fold) : 1
      return [x, y, z, u * (span + 3 * folds * depth), t * h, shade, opacity]
    })
    b.add(drape, cloth, [0, 0, 0])
  }
}

export function curtain(b: Model) {
  const tint = b.tint('#ded6c9')
  const sheer = new Color(tint).lerp(new Color('#fffaf3'), 0.81)
  curtainTrack(b, fabric(tint), false)
  curtainTrack(b, { finish: 'voile', color: '#' + sheer.getHexString() }, true)
}

export function art(b: Model) {
  const { w, d, h } = b
  const height = Math.min(0.83, w * 0.66)
  const center = h - height / 2
  const paper = '#f6f0e3'
  const tint = b.tint('#b36e4e')
  b.box(oak('#8b6957'), [0, center, 0], [w, height, d], 0.005)
  b.box(paper, [0, center, d / 2], [w - 0.034, height - 0.034, 0.001])
  const radius = height * 0.155
  const design = b.seed % 4
  const layer = d / 2 + 0.002
  if (design === 0) {
    const y = center - height * 0.11
    for (const [i, color] of [tint, '#d9a580', '#b19574', '#798e85'].entries()) {
      const r = height * (0.387 - i * 0.075)
      b.add(new RingGeometry(r - 0.04, r, 44, 1, 0, Math.PI), color, [0, y, layer])
      for (const side of sides)
        b.box(color, [side * (r - 0.02), y - 0.061, layer], [0.04, 0.122, 0.001])
    }
    return
  }
  if (design === 1 || design === 3) {
    const angle = design === 1 ? 0 : Math.PI
    b.add(new CircleGeometry(height * 0.25, 48), tint, [-0.132, center + 0.031, layer])
    b.add(new CircleGeometry(height * 0.139, 40), '#dcb88d', [0.133, center - 0.139, layer])
    for (let i = 0; i < 9; i++) {
      const r = 0.062 + 0.015 * i
      b.add(new RingGeometry(r, r + 0.005, 42, 1, angle, Math.PI), '#46392f', [
        0.046,
        center + 0.053,
        layer + 0.002,
      ])
      for (const sign of sides) {
        b.box(
          '#46392f',
          [0.046 + sign * (r + 0.0025), center + 0.053 - Math.cos(angle) * 0.099, layer + 0.002],
          [0.005, 0.198, 0.001],
        )
      }
    }
    return
  }
  b.add(new CircleGeometry(radius, 40), '#d39250', [
    w * 0.197,
    center + height * 0.19,
    d / 2 + 0.001,
  ])
  // Three irregular overlapping silhouettes within a blank mat.
  const l = w * 0.418
  const floor = -height * 0.38
  for (let i = 0; i < 3; i++) {
    const path = new Shape()
    const drift = (0.04 - i * 0.107) * height
    path.moveTo(-l, floor)
    path.lineTo(-l, drift)
    path.bezierCurveTo(
      -l * 0.45,
      drift + height * (0.54 - 0.24 * i),
      l * 0.12,
      drift - height * 0.3,
      l,
      drift + height * (0.1 * i - 0.04),
    )
    path.lineTo(l, floor)
    path.closePath()
    b.add(new ShapeGeometry(path), [tint, '#d2b59a', '#455d54'][i], [
      0,
      center,
      d / 2 + 0.002 + i * 0.001,
    ])
  }
}

export function pendant(b: Model) {
  b.cylinder(metal(), [0, b.h - 0.016, 0], 0.06, 0.032)
  b.cylinder('#49423e', [0, 2.25, 0], 0.005, 0.84)
  b.cylinder(metal('#b08a57'), [0, 1.824, 0], 0.029, 0.096)
  b.vessel(
    b.tint('#ddd0bb'),
    [0, 1.605, 0],
    [
      [0.03, 0.15],
      [0.111, 0.105],
      [0.19, 0.055],
      [0.21, 0.014],
      [0.21, 0.02],
      [0.187, 0.062],
      [0.105, 0.119],
      [0.03, 0.18],
      [0, 0.18],
    ],
    32,
  )
  b.oval(light, [0, 1.65, 0], [0.178, 0.161, 0.178])
}
