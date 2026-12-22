import { boucle, fabric, metal, oak, sides, surface, tau, wool } from './model'
import type { Model, Paint, Triple } from './model'

// Cross-section from underside to crown. Closely spaced rings form the welt.
const padding = [
  [0, -0.94, 0.66],
  [0.89, -0.89, 0.71],
  [0.98, -0.67, 0.8],
  [1, -0.17, 0.87],
  [0.998, 0.4, 0.94],
  [0.993, 0.447, 0.65],
  [1, 0.498, 1.03],
  [0.982, 0.698, 0.98],
  [0.938, 0.86, 1],
  [0.79, 0.957, 1],
  [0.46, 0.99, 1],
  [0, 1, 1],
]

function cushion(
  b: Model,
  paint: Paint,
  at: Triple,
  [w, h, d]: Triple,
  rotation?: Triple,
  bow = 0,
) {
  const rows = padding.length - 1
  const shape = surface(w < 0.55 ? 24 : 32, rows, (u, v) => {
    const [radius, height, shade] = padding[Math.round(v * rows)]
    const angle = u * tau
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    // A rounded rectangular section, slightly fuller at the sides.
    const extent = (cos ** 8 + sin ** 8) ** (-1 / 8)
    const x = cos * extent * radius
    const z = sin * extent * radius
    const sag = 0.021 * Math.sin(6 * x + 2 * z + at[0] * 7) * (1 - z * z)
    const loft = h * 0.5 * (height + sag - 0.02 * (x * z) ** 2)
    const edge = h * (0.5 - height / 2)
    return [
      (w * x) / 2,
      loft + bow * x * x,
      (d * z) / 2,
      x * (w / 2 + edge),
      z * (d / 2 + edge),
      shade,
    ]
  })
  b.add(shape, paint, at, rotation)
}

function pillow(b: Model, paint: Paint, position: Triple, [w, h, d]: Triple, rotation: Triple) {
  // Densely sample the seam. Both skins meet at the same puckered perimeter.
  const phase = 13 * position[0] + 5 * position[2]
  for (const side of sides) {
    const skin = surface(16, 12, (s, t) => {
      const u = Math.sin((s - 0.5) * Math.PI)
      const v = side * Math.sin((t - 0.5) * Math.PI)
      const loft = ((1 - u * u) * (1 - v * v)) ** 0.39
      const pinch = (1 - loft) * Math.sin(11 * v + 4 * u + phase) ** 6
      const fold = 0.011 * Math.sin(6 * u + 1.7 * v + phase) + 0.008 * Math.sin(9 * v - u + phase)
      const x = u * w * (0.475 + v * v * 0.023) - 0.008 * u * pinch
      const y = side * h * loft * (0.508 - 0.255 * pinch) + fold
      const z = -v * d * (0.47 + u * u * 0.018) + 0.007 * Math.cos(u * 9 + phase)
      return [x, y, z, s * w, t * d, 1 - 0.23 * (1 - loft) ** 3 - 0.12 * pinch]
    })
    b.add(skin, paint, position, rotation)
  }
}

// A turned-back cuff at the top of the duvet. Each pair is depth and height.
const cuff = [
  [0, 0.01],
  [0.002, 0.026],
  [0.022, 0.044],
  [0.091, 0.038],
  [0.154, 0.042],
  [0.171, 0.028],
  [0.169, 0.008],
]

function cover(b: Model, paint: Paint, throwBlanket = false) {
  const columns = b.w > 1 ? 42 : 30
  const rows = throwBlanket ? 20 : 34
  const phase = b.seed % 7
  const roll = (distance: number) => (Math.min(1, distance * 2) * Math.PI) / 2
  const drop = (distance: number) =>
    0.076 * (1 - Math.cos(roll(distance))) + 0.215 * Math.max(0, distance - 0.5)
  const skin = surface(columns, rows, (s, t) => {
    // Turn the surface smoothly over the mattress, then let its edges hang.
    const u = 2 * s - 1
    const side = Math.max(0, 1 - ((1 - Math.abs(u)) * columns) / 8)
    const foot = throwBlanket ? 0 : Math.max(0, 1 - (t * rows) / 4)
    const x = (b.w / 2 - 0.104) * Math.max(-1, Math.min(1, (u * columns) / (columns - 8)))
    const row = Math.round((1 - t) * rows)
    const folded = !throwBlanket && row < cuff.length
    const start = -0.37
    const end = b.d / 2 - 0.097
    const z = throwBlanket
      ? 0.28 + (end - 0.41) * (0.5 + 0.5 * Math.cos(Math.PI * t)) + x * 0.05
      : folded
        ? start + cuff[row][0]
        : Math.min(end, start + ((end - start) * (row - 3)) / (rows - 7))
    const pull = 9 * x + Math.sin(3 * z + phase) + 4 * z
    const gathers = Math.sin(24 * x - 8 * z + 1.4 * Math.cos(pull))
    const wrinkle =
      0.012 * Math.sin(pull) + 0.009 * gathers + 0.006 * Math.cos(13 * z + 4 * x - phase)
    const edge = Math.sin(roll(side))
    const band = Math.min(row, rows - row)
    const hem = throwBlanket && (band === 2 || band === 4)
    const lift = throwBlanket
      ? 0.012 + 0.013 * Math.min(1, band) + (hem ? 0.002 : 0)
      : folded
        ? cuff[row][1]
        : 0
    const tail = Math.sin(roll(foot))
    const y = 0.551 + wrinkle + lift * (1 - edge * 0.9) - Math.hypot(drop(side), drop(foot))
    const dx =
      Math.sign(u) * edge * (0.075 + lift * 0.43 + 0.005 * side + 0.004 * Math.sin(z * 24 + phase))
    const dz = tail * 0.077 + foot * 0.008 + 0.009 * Math.sin(x * 12 + 3 * z + phase)
    const shade = (hem ? 1.37 : 1) * (0.96 + wrinkle * 3 - 0.13 * Math.max(side, foot))
    return [x + dx, y, z + dz, x + Math.sign(u) * side * 0.22, z + foot * 0.21, shade]
  })
  b.add(skin, paint, [0, 0, 0])
}

// Each children's bed has its own soft toy, stable across edits and reloads.
function toy(b: Model) {
  const rabbit = b.seed % 3 === 2
  const fur = fabric(rabbit ? '#b5a18c' : '#b56135')
  const white = fabric('#f2dfc3')
  b.shadow(0.355, 0.277, 0.26, -0.15, -0.141, 0.55)
  b.oval(fur, [-0.15, 0.642, -0.144], [0.205, 0.245, 0.154])
  b.oval(white, [-0.15, 0.634, -0.086], [0.14, 0.172, 0.056])
  b.oval(fur, [-0.15, 0.789, -0.141], [0.251, 0.206, 0.193])
  for (const side of sides) {
    b.oval(
      fur,
      [-0.15 + side * (rabbit ? 0.066 : 0.091), rabbit ? 0.934 : 0.866, -0.14],
      [0.082, rabbit ? 0.234 : 0.158, 0.067],
      [0, 0, -side * 0.36],
      10,
    )
    b.oval(
      white,
      [-0.15 + side * 0.058, 0.755, -0.081],
      [0.123, 0.083, 0.087],
      [0, 0, side * 0.32],
      10,
    )
    b.oval('#33241b', [-0.15 + side * 0.047, 0.797, -0.051], [0.017, 0.021, 0.019], undefined, 8)
    b.oval(
      fur,
      [-0.15 + side * 0.103, 0.663, -0.098],
      [0.056, 0.117, 0.056],
      [0, 0, side * 0.34],
      10,
    )
    b.oval(fur, [-0.15 + side * 0.088, 0.577, -0.067], [0.092, 0.072, 0.117], undefined, 10)
  }
  b.oval('#463128', [-0.15, 0.754, -0.029], [0.038, 0.031, 0.023], undefined, 8)
}

export function bed(b: Model, double: boolean) {
  const { w, d, h } = b
  const color = b.tint(double ? '#879181' : '#7292a9')
  const upholstery = boucle(double ? '#b9a992' : color)
  b.shadow(w + 0.34, d + 0.45, 0.35)
  b.box(oak('#725342'), [0, 0.063, 0], [w - 0.19, 0.126, d - 0.2], 0.022)
  b.box(upholstery, [0, 0.22, 0.016], [w, 0.235, d - 0.038], 0.06)
  b.box(fabric('#f9f6ee'), [0, 0.405, 0.048], [w - 0.084, 0.19, d - 0.163], 0.067)
  const panels = double ? 4 : 1
  for (let i = 0; i < panels; i++) {
    const x = ((i - (panels - 1) / 2) * w) / panels
    b.box(
      upholstery,
      [x, (h + 0.17) / 2, -d / 2 + 0.059],
      [w / panels - 0.004, h - 0.17, 0.116],
      0.049,
    )
  }
  cover(b, fabric('#f1ecdf'))
  cover(b, wool(color), true)
  for (const side of double ? sides : [0]) {
    const x = side * 0.402
    pillow(b, fabric('#fcf8f0'), [x, 0.597, -0.68], [0.742, 0.228, 0.507], [0.22, side * 0.032, 0])
    pillow(
      b,
      fabric(double ? '#ded6c6' : '#fcf5e8'),
      [x, 0.682, -0.484],
      [0.63, 0.165, 0.43],
      [0.97, -0.067 * side, 0.021],
    )
  }
  if (double)
    pillow(b, wool(color), [0, 0.702, -0.318], [0.566, 0.16, 0.285], [1.14, 0.036, -0.026])
  else toy(b)
}

export function ottoman(b: Model) {
  const { w, d } = b
  b.shadow(w + 0.24, d + 0.23)
  b.box('#554539', [0, 0.069, 0], [w - 0.13, 0.138, d - 0.125], 0.03)
  b.box(boucle(b.tint('#bcad96')), [0, 0.176, 0], [w - 0.02, 0.183, d - 0.02], 0.045)
  cushion(b, boucle(b.tint('#d5c7b4')), [0, 0.351, 0], [w, 0.178, d])
}

export function sofa(b: Model) {
  const { w, d } = b
  const body = boucle(b.tint('#c2b49f'))
  const seat = boucle(b.tint('#d5c7b4'))
  b.shadow(w + 0.45, d + 0.31, 0.38)
  b.box('#5d4732', [0, 0.068, 0], [w - 0.16, 0.136, d - 0.12], 0.027)
  b.box(body, [0, 0.18, 0], [w, 0.18, d], 0.05)
  b.box(body, [0, 0.442, -d / 2 + 0.1], [w - 0.02, 0.51, 0.2], 0.066)
  for (const side of sides) {
    cushion(
      b,
      body,
      [side * (w / 2 - 0.094), 0.431, 0.031],
      [0.45, 0.182, d - 0.074],
      [0, 0, (-side * Math.PI) / 2],
    )
  }
  const width = (w - 0.37) / 3
  for (const section of [-1, 0, 1]) {
    const x = section * width
    cushion(b, seat, [x, 0.355, 0.103], [width - 0.003, 0.19, d - 0.209])
    cushion(
      b,
      seat,
      [x, 0.609, -0.164],
      [width - 0.002, 0.224, 0.426],
      [1.36 + 0.024 * section, 0.006 * section, 0],
    )
    b.shadow(width * 1.1, 0.27, 0.3, x, -0.083, 0.452)
    if (section) b.shadow(0.44, 0.26, 0.24, section * 0.82, 0.088, 0.452)
  }
  pillow(b, wool('#697e67'), [-0.848, 0.607, 0.039], [0.408, 0.174, 0.387], [1.22, 0.41, 0.09])
  pillow(b, wool('#d6baa0'), [0.87, 0.604, 0.034], [0.392, 0.17, 0.383], [1.24, -0.38, -0.05])
  pillow(b, fabric('#a96444'), [0.591, 0.565, 0.11], [0.357, 0.156, 0.295], [1.12, -0.28, 0.16])
}

function turnedLegs(b: Model, y: number, paint: Paint) {
  for (const i of sides)
    for (const j of sides) {
      const x = i * (b.w / 2 - 0.038)
      const z = j * (b.d / 2 - 0.039)
      b.rod(paint, [x, 0, z], [x * 0.72, y, z * 0.68], 0.022, 0.013)
      b.shadow(0.118, 0.118, 0.25, x, z)
    }
}

export function armchair(b: Model) {
  b.shadow(0.92, 0.9)
  turnedLegs(b, 0.28, oak('#a58465'))
  const seat = boucle(b.tint('#a9ad91'))
  cushion(b, seat, [0, 0.327, 0.022], [0.65, 0.21, 0.628])
  cushion(b, seat, [0, 0.535, -0.25], [0.65, 0.146, 0.513], [1.44, 0, 0], 0.059)
  for (const i of sides) b.box(seat, [i * 0.303, 0.469, -0.014], [0.097, 0.36, 0.635], 0.047)
  pillow(b, wool('#eee2ca'), [0, 0.554, -0.106], [0.44, 0.139, 0.28], [1.17, 0.03, -0.08])
}

export function chair(b: Model, kind: 'desk' | 'dining' | 'stool') {
  const { w, d, h } = b
  const desk = kind === 'desk'
  const stool = kind === 'stool'
  const top = stool ? 0.674 : 0.456
  const seat = fabric(b.tint(desk ? '#a0afa8' : '#cbb597'))
  const frame = desk || stool ? metal() : oak('#a78968')
  b.shadow(w + 0.136, d + 0.13, 0.193)
  if (desk) {
    b.cylinder(frame, [0, 0.24, 0], 0.033, 0.32)
    for (let i = 0; i < 5; i++) {
      const x = 0.216 * Math.sin((i * tau) / 5)
      const z = 0.216 * Math.cos((i * tau) / 5)
      b.rod(frame, [x, 0.054, z], [0, 0.111, 0], 0.022, 0.017)
      b.oval('#403a31', [x, 0.032, z], [0.062, 0.064, 0.061], undefined, 8)
      b.shadow(0.126, 0.126, 0.26, x, z)
    }
  } else {
    turnedLegs(b, top - 0.044, frame)
    if (stool) b.rod(frame, [-0.14, 0.212, 0.149], [0.14, 0.212, 0.149], 0.011)
  }
  cushion(b, seat, [0, top - 0.048, 0.017], [w - 0.012, 0.096, d - 0.046])
  const bottom = top + (stool ? -0.04 : 0.046)
  const backZ = (x: number) => -d / 2 + 0.053 + x * x * 1.39
  for (const i of sides) {
    const x = i * w * 0.277
    b.rod(frame, [x, top - 0.056, backZ(x) + 0.013], [x, bottom + 0.091, backZ(x) + 0.007], 0.012)
  }
  const span = w - 0.012
  cushion(
    b,
    seat,
    [0, (bottom + h) / 2, backZ(0)],
    [span, 0.073, h - bottom],
    [1.49, 0, 0],
    backZ(span / 2) - backZ(0),
  )
}
