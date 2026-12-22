import { CircleGeometry } from 'three'
import { books, bouquet, plantInPot } from './decor'
import { fabric, light, metal, oak, sides, stone, surface } from './model'
import type { Model, Triple } from './model'

const brass = metal('#bf935d')

function clothes(b: Model, x: number, width: number, bay: number) {
  const { h, d, seed } = b
  const shelf = h - 0.2
  const type = (seed + bay) % 5
  if (type === 0) {
    b.box('#a6947d', [x, shelf + 0.061, -0.016], [width - 0.112, 0.122, d - 0.177], 0.01)
    b.box('#dfd3bf', [x, shelf + 0.133, -0.016], [width - 0.097, 0.025, d - 0.162], 0.006)
    b.box('#766957', [x, shelf + 0.146, 0.096], [0.115, 0.002, 0.034])
    return
  }
  if (type === 2) {
    for (const [i, color] of ['#a39b8e', '#cac0aa', '#eee7d9'].entries()) {
      b.box(
        fabric(color),
        [x + (i - 1) * 0.009, shelf + 0.026 + 0.052 * i, -0.022 + 0.012 * i],
        [width - 0.093 - 0.022 * i, 0.052, d - 0.185 - 0.024 * i],
        0.021,
      )
    }
    for (const z of [0.094, 0.109])
      b.box(fabric('#b5ac9e'), [x + 0.009, shelf + 0.156, z], [width - 0.181, 0.001, 0.007])
    return
  }

  const linen = [
    '#ede5d8',
    '#d9ccb8',
    '#bda995',
    '#a99c8c',
    '#818b7e',
    '#586269',
    '#8b9698',
    '#c0bcb4',
  ]
  const pitch = 0.066
  const n = Math.floor((width - 0.036) / pitch) - (type === 3 ? 1 : 0)
  const slack = width - 0.036 - n * pitch
  for (let i = 0; i < n; i++) {
    const gap = type === 4 ? slack : i < n / 2 ? 0 : slack * 0.62
    const dx = x - width / 2 + 0.018 + (i + 0.5) * pitch + gap
    const phase = seed + bay * 3 + i
    // A cut through the shoulders. The ends narrow towards the sleeves.
    const garment = surface(6, 8, (u, v) => {
      const t = Math.cos(v * Math.PI)
      const a = (u - 0.5) * Math.PI
      const reach = 0.192 + 0.022 * Math.sin(phase)
      const span = (0.026 + 0.004 * Math.cos(phase)) * (1 - 0.25 * t * t)
      const rise = (0.164 - 0.068 * Math.abs(t)) * Math.cos(a) ** 0.24
      const y = v === 0 || v === 1 ? 0 : rise
      return [span * Math.sin(a) + 0.005 * t * Math.sin(phase), y, reach * t, u * 0.1, v * 0.45]
    })
    b.add(garment, fabric(linen[phase % linen.length]), [dx, shelf, 0])
  }
  b.rod(metal('#ad9c80'), [x - width / 2, h - 0.026, 0], [x + width / 2, h - 0.026, 0], 0.011)
}

export function wardrobe(b: Model) {
  const { w, d, h } = b
  const section = h < 2
  const doors = Math.max(2, Math.round(w / 0.538))
  const panel = (w - 0.032) / doors
  const front = b.tint('#e4ded0')
  b.shadow(w + 0.24, d + 0.19, 0.31)
  b.box(oak('#917966'), [0, 0.05, -0.012], [w - 0.092, 0.1, d - 0.052])
  const body = h - (section ? 0.2 : 0)
  b.box(oak(), [0, (body + 0.078) / 2, -0.018], [w, body - 0.078, d - 0.036], 0.006)
  if (section) {
    b.box(oak(), [0, h - 0.1, -d / 2 + 0.009], [w, 0.2, 0.018])
    for (let i = 0; i <= doors; i++) {
      b.box(oak(), [i * panel - (w - 0.032) / 2, h - 0.1, -0.015], [0.016, 0.2, d - 0.049])
    }
  }
  b.box('#796d5e', [0, h / 2 + 0.036, d / 2 - 0.033], [w - 0.024, h - 0.092, 0.01])
  for (let i = 0; i < doors; i++) {
    const x = (i - (doors - 1) / 2) * panel
    if (section) clothes(b, x, panel, i)
    const accent = doors > 2 && i === doors - 1
    b.box(
      accent ? oak() : front,
      [x, h / 2 + 0.038, d / 2 - 0.019],
      [panel - 0.005, h - 0.095, 0.022],
      0.004,
    )
    if (accent) {
      const grooves = Math.round(panel / 0.04)
      for (let g = 0; g < grooves; g++) {
        b.box(
          oak('#dfc7a6'),
          [x + panel * ((g + 0.5) / grooves - 0.5), h / 2 + 0.038, d / 2 - 0.005],
          [0.012, h - 0.099, 0.008],
        )
      }
    } else {
      const pull = x + (i % 2 === 0 ? 1 : -1) * (panel / 2 - 0.038)
      b.box(
        metal('#786257'),
        [pull, section ? 0.73 : 1.171, d / 2 - 0.002],
        [0.012, section ? 0.33 : 0.677, 0.016],
        0.002,
      )
    }
  }
}

function drawers(b: Model, count: number) {
  const { w, d, h } = b
  b.shadow(w + 0.18, d + 0.17)
  b.box(oak('#ab9072'), [0, 0.047, 0], [w - 0.073, 0.094, d - 0.072], 0.008)
  b.box(oak(), [0, (h + 0.085) / 2, -0.005], [w, h - 0.085, d - 0.01], 0.016)
  b.box('#70543d', [0, (h + 0.085) / 2, d / 2 - 0.011], [w - 0.035, h - 0.121, 0.005])
  const dy = (h - 0.117) / count
  for (let i = 0; i < count; i++) {
    b.box(
      b.tint('#eee6d9'),
      [0, 0.104 + (i + 0.5) * dy, d / 2 - 0.003],
      [w - 0.04, dy - 0.014, 0.012],
      0.004,
    )
  }
}

export function nightstand(b: Model) {
  drawers(b, 2)
  b.cylinder(stone(), [0, b.h + 0.018, 0], 0.091, 0.036)
  b.cylinder(brass, [0, b.h + 0.123, 0], 0.016, 0.186)
  b.vessel(
    light,
    [0, b.h + 0.193, 0],
    [
      [0, 0],
      [0.121, 0],
      [0.123, 0.018],
      [0.112, 0.065],
      [0.087, 0.098],
      [0.051, 0.121],
      [0, 0.13],
    ],
  )
  b.shadow(0.26, 0.26, 0.18, 0, 0, b.h + 0.002)
}

export function dresser(b: Model) {
  drawers(b, 3)
  books(b, [-0.24, b.h, 0.032])
  plantInPot(b, [0.304, b.h, -0.036], 0.357)
  for (const [i, color] of ['#858974', '#b87150', '#e4c588', '#665949'].entries()) {
    const height = 0.208 - i * 0.008
    b.box(color, [0.05 + i * 0.031, b.h + height / 2, 0], [0.028, height, 0.142], 0.003)
  }
}

function laptop(b: Model) {
  const { h } = b
  const silver = metal('#cfcdca')
  b.shadow(0.445, 0.317, 0.26, 0, 0.036, h + 0.001)
  b.box(silver, [0, h + 0.009, 0.036], [0.353, 0.018, 0.237], 0.007)
  b.rod(metal(), [-0.136, h + 0.017, -0.074], [0.136, h + 0.017, -0.074], 0.007)
  b.box('#747578', [0, h + 0.0185, 0.103], [0.126, 0.001, 0.075])
  b.box(silver, [0, h + 0.019, 0.103], [0.123, 0.001, 0.072])

  b.box('#696a6a', [0, h + 0.0185, 0], [0.304, 0.001, 0.11])
  const keys = (count: number) => Array<number>(count).fill(1)
  // Each row spans 15 key widths, including modifiers and the space bar.
  const rows = [
    keys(15),
    [...keys(13), 2],
    [1.5, ...keys(12), 1.5],
    [1.75, ...keys(11), 2.25],
    [2.25, ...keys(10), 2.75],
    [1.25, 1.25, 1.25, 1.25, 5, 1.25, 1.25, 1.25, 1.25],
  ]
  for (const [row, widths] of rows.entries()) {
    let x = -0.15
    for (const units of widths) {
      const width = units * 0.02
      b.box(
        '#2d3032',
        [x + width / 2, h + 0.0205, (row - 2.5) * 0.018],
        [width - 0.0025, 0.003, 0.015],
      )
      x += width
    }
  }

  const tilt: Triple = [-0.195, 0, 0]
  const screen: Triple = [0, h + 0.126, -0.095]
  b.box(metal('#323236'), [0, h + 0.123, -0.102], [0.351, 0.225, 0.011], 0.005, tilt)
  // The wallpaper shares the scene's materials and needs no external texture.
  for (const [i, color] of ['#acc7c8', '#62888b', '#345561'].entries()) {
    const layer = surface(i ? 20 : 1, 1, (u, v) => {
      const height = i ? 0.139 - i * 0.036 + 0.022 * Math.sin(7 * u + i * 2) : 0.196
      return [0.334 * (u - 0.5), v * height - 0.098, i * 0.0006, u, v, 1.2 - v * 0.6]
    })
    b.add(layer, color, screen, tilt)
  }
  b.add(new CircleGeometry(0.017, 16).translate(-0.083, 0.045, 0.0006), '#ffe1af', screen, tilt)
}

export function desk(b: Model) {
  const { w, d, h } = b
  const accent = b.tint('#869c9a')
  b.shadow(w + 0.07, d + 0.067, 0.18)
  b.box(oak(), [0, h - 0.024, 0], [w, 0.048, d], 0.012)
  for (const side of sides) {
    const x = (w / 2 - 0.069) * side
    for (const end of sides) {
      b.rod(
        oak('#b79c7c'),
        [x, 0, end * (d / 2 - 0.051)],
        [x * 0.96, h - 0.046, end * 0.172],
        0.03,
        0.021,
      )
    }
  }
  b.box(accent, [0, h - 0.095, 0], [w - 0.27, 0.094, d - 0.086], 0.009)
  b.box('#d5bda3', [0, h - 0.079, d / 2 - 0.044], [0.124, 0.015, 0.015], 0.005)

  laptop(b)
  books(b, [0.383, h, 0.102], accent)
  b.cylinder(accent, [0.486, h + 0.058, -0.131], 0.044, 0.116)
  for (const [i, color] of ['#c2764b', '#d5a54a', '#727e8b', '#8c9b73', '#73524c'].entries()) {
    b.rod(
      color,
      [0.486, h + 0.059, -0.131],
      [0.443 + 0.019 * i, h + 0.18 + Math.sin(i) * 0.017, -0.12],
      0.005,
    )
  }

  b.cylinder('#eae6de', [-0.492, h + 0.011, -0.112], 0.083, 0.022)
  b.rod(brass, [-0.492, h + 0.018, -0.112], [-0.492, h + 0.361, -0.112], 0.009)
  b.rod(brass, [-0.492, h + 0.354, -0.112], [-0.349, h + 0.393, -0.063], 0.009)
  b.cylinder(accent, [-0.349, h + 0.344, -0.063], 0.043, 0.11, 0.081, [0.11, 0, 0.21])
  b.oval(light, [-0.337, h + 0.293, -0.073], [0.139, 0.052, 0.139])
}

export function tvConsole(b: Model) {
  const { w, d, h } = b
  const screen = Math.min(1.524, w * 0.672, (h - 0.487) / 0.562)
  b.shadow(w + 0.29, d + 0.19)
  b.box('#625044', [0, 0.046, 0], [w - 0.12, 0.092, d - 0.095])
  b.box(oak(), [0, 0.231, -0.005], [w, 0.29, d - 0.01], 0.014)
  for (const i of [-1, 0, 1]) {
    b.box(
      b.tint('#d8ccbb'),
      [(i * (w - 0.035)) / 3, 0.23, d / 2 - 0.007],
      [(w - 0.054) / 3, 0.25, 0.019],
      0.004,
    )
  }
  b.box('#272626', [0, 0.418, 0.056], [0.863, 0.074, 0.098], 0.019)
  if (h < 1.3) {
    for (const sign of sides) {
      b.box('#393837', [sign * screen * 0.354, 0.45, -d / 2 + 0.062], [0.028, 0.15, 0.026])
    }
  } else b.box('#393837', [0, 1.097, -d / 2 + 0.025], [0.385, 0.305, 0.05])
  const y = h - screen * 0.281
  b.box('#1b1a1b', [0, y, -d / 2 + 0.061], [screen, screen * 0.562, 0.033], 0.011)
  b.reflective(
    'screen',
    '#282d32',
    [0, y, -d / 2 + 0.079],
    [screen - 0.019, screen * 0.562 - 0.022, 0.004],
  )
  b.box('#9c9b97', [0, h - screen * 0.562 + 0.007, -d / 2 + 0.081], [0.028, 0.003, 0.001])
  books(b, [-w / 2 + 0.219, 0.376, 0])
  bouquet(b, [w / 2 - 0.18, 0.376, 0])
}

export function entry(b: Model) {
  const { w, d, h } = b
  const wall = -d / 2
  b.shadow(w + 0.185, d + 0.17)
  b.box(oak(), [0, h / 2, wall + 0.019], [w, h, 0.038], 0.009)
  for (let i = 0; i < 8; i++) {
    b.box(oak('#e1c8a8'), [-w / 2 + 0.016 + 0.036 * i, h / 2, wall + 0.043], [0.019, h, 0.011])
  }
  if (h > 1.99) {
    b.box(metal('#9e8264'), [0.145, 1.333, wall + 0.052], [0.498, 1.308, 0.03], 0.014)
    b.reflective('mirror', '#bdc6c4', [0.145, 1.333, wall + 0.068], [0.478, 1.29, 0.004])
    for (let i = 0; i < 2; i++) {
      const x = -w / 2 + 0.059 + 0.145 * i
      b.rod(metal(), [x, 1.63, wall + 0.047], [x, 1.642, wall + 0.124], 0.012)
    }
  }
  b.box(oak(), [0, 0.356, 0.02], [w, 0.072, d - 0.04], 0.012)
  b.box(oak(), [0, 0.087, 0.014], [w, 0.048, d - 0.052], 0.009)
  for (const side of sides) {
    b.box(oak(), [side * (w / 2 - 0.016), 0.18, 0.006], [0.032, 0.36, d - 0.063])
  }
  b.box(fabric(b.tint('#b7a691')), [0, 0.44, 0.021], [w - 0.034, 0.096, d - 0.065], 0.032)
}
