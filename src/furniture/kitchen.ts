import { books, bouquet, mug, plantInPot } from './decor'
import { ceramic, fabric, glass, light, metal, oak, sides, stone, tau, wool } from './model'
import type { Model, Paint, Triple } from './model'

const tap = metal('#605b52')
const walnut = oak('#9d7756')

export function faucet(b: Model, [x, y, z]: Triple, height: number) {
  const r = 0.017
  b.cylinder(tap, [x, y + 0.047, z], 0.025, 0.094)
  b.line(
    tap,
    [
      [x, y + 0.067, z],
      [x, y + height - 0.068, z],
      [x, y + height, z + 0.035],
      [x, y + height, z + 0.141],
      [x, y + height - 0.064, z + 0.18],
    ],
    r,
  )
  b.cylinder(tap, [x, y + height - 0.072, z + 0.18], 0.019, 0.029)
  b.rod(tap, [x, y + 0.083, z], [x + 0.074, y + 0.121, z], 0.009)
}

function hob(b: Model, x: number, y: number) {
  b.box('#242524', [x, y + 0.004, 0.008], [0.662, 0.012, 0.503], 0.006)
  for (const i of sides)
    for (const j of sides) {
      const radius = i !== j ? 0.094 : 0.078
      b.cylinder('#666967', [x + i * 0.149, y + 0.011, j * 0.108 - 0.016], radius, 0.002)
      b.cylinder('#252625', [x + i * 0.149, y + 0.013, j * 0.108 - 0.016], radius - 0.003, 0.002)
    }
  for (let i = -2; i < 3; i++) {
    b.box('#b5b2a9', [x + i * 0.035, y + 0.011, 0.224], [0.014, 0.002, 0.005])
  }
}

function oven(b: Model, x: number) {
  b.box('#212121', [x, 1.16, 0.285], [0.59, 0.601, 0.031], 0.008)
  b.box(metal('#32302e'), [x, 1.13, 0.303], [0.484, 0.364, 0.008])
  b.box(metal('#93877e'), [x, 1.354, 0.327], [0.511, 0.027, 0.034], 0.011)
  b.box('#535454', [x, 1.41, 0.303], [0.123, 0.043, 0.004])
  for (const i of sides) {
    b.cylinder(metal('#bbb2a6'), [x + 0.196 * i, 1.411, 0.307], 0.029, 0.037, 0.029, [
      Math.PI / 2,
      0,
      0,
    ])
  }
}

function counter(b: Model, w: number, top: number) {
  const x = 0.905
  const sink = metal('#706e65')
  const quartz = stone('#f7f1e6')
  // Separate slabs leave an open sink below the rim.
  b.box(quartz, [0, top - 0.019, -0.245], [w, 0.038, 0.13])
  b.box(quartz, [0, top - 0.019, 0.2525], [w, 0.038, 0.115])
  for (const i of sides) {
    const length = w / 2 - x * i - 0.243
    b.box(quartz, [x + i * (0.243 + length / 2), top - 0.019, 0.0075], [length, 0.038, 0.375])
    b.box(sink, [x + i * 0.242, top - 0.079, 0.0075], [0.009, 0.162, 0.383])
    b.box(sink, [x, top - 0.079, 0.0075 + i * 0.188], [0.491, 0.162, 0.009])
  }
  b.box(sink, [x, top - 0.154, 0.0075], [0.488, 0.01, 0.376])
  b.cylinder('#484443', [x, top - 0.148, 0], 0.037, 0.003)
  faucet(b, [x, top, -0.234], 0.318)
  hob(b, -0.426, top)
  plantInPot(b, [-1.143, top, -0.102], 0.369, '#b3957a')
  b.box(walnut, [0.335, top + 0.148, -0.217], [0.314, 0.308, 0.027], 0.013, [-0.182, 0, 0])
  b.box(walnut, [0.335, top + 0.334, -0.254], [0.069, 0.112, 0.027], 0.012, [-0.182, 0, 0])
  b.cylinder('#dbd5c4', [0.239, top + 0.071, -0.054], 0.064, 0.142)
  b.cylinder(walnut, [0.239, top + 0.15, -0.054], 0.065, 0.016)
}

export function kitchen(b: Model) {
  const { w, h, d } = b
  const tall = 0.625
  const inner = w - tall * 2
  const top = 0.918
  const lacquer = b.tint('#e0d7c8')
  const upper = h > 1.5
  b.shadow(w + 0.4, d + 0.254, 0.3)
  b.box('#746454', [0, 0.055, -0.035], [w - 0.048, 0.11, d - 0.085])
  for (const i of sides) {
    const x = i * (w / 2 - tall / 2)
    b.box(oak(), [x, h / 2 + 0.055, -0.021], [tall, h - 0.11, d - 0.042], 0.007)
    if (!upper) {
      b.box(lacquer, [x, (h + 0.11) / 2, 0.281], [tall - 0.012, h - 0.12, 0.031], 0.005)
      continue
    }
    const split = i === 1 ? 0.824 : 1.461
    b.box(lacquer, [x, (h + split) / 2, 0.281], [tall - 0.012, h - split - 0.012, 0.031], 0.005)
    const lower = i === 1 ? split : 0.857
    b.box(lacquer, [x, (lower + 0.11) / 2, 0.281], [tall - 0.012, lower - 0.12, 0.031], 0.005)
    if (i === -1) oven(b, x)
    else b.box(metal('#75685e'), [x - 0.256, 1.184, 0.307], [0.014, 0.598, 0.023], 0.006)
  }

  b.box('#776350', [0, 0.397, -0.029], [inner, 0.576, d - 0.056])
  b.box(oak(), [0, 0.781, -0.29], [inner, 0.2, 0.04])
  b.box('#726153', [0, 0.492, 0.274], [inner, 0.766, 0.016])
  const module = inner / 5
  for (let i = -2; i <= 2; i++) {
    const x = i * module
    for (let drawer = 0; drawer < 3; drawer++) {
      b.box(lacquer, [x, 0.235 + drawer * 0.256, 0.291], [module - 0.007, 0.243, 0.026], 0.005)
    }
    if (upper) b.box(oak(), [x, 2.031, -0.14], [module - 0.006, 0.938, 0.34], 0.006)
  }
  if (upper) {
    b.box(stone(), [0, 1.229, -0.292], [inner, 0.675, 0.036])
    b.box(light, [0, 1.559, -0.024], [inner - 0.022, 0.009, 0.017])
    b.box(metal('#9a8b78'), [-0.426, 1.553, -0.141], [0.688, 0.018, 0.244])
  }
  counter(b, inner, top)
}

function fruitBowl(b: Model, x: number, y: number) {
  b.shadow(0.344, 0.317, 0.19, x, 0, y + 0.002)
  b.vessel(
    ceramic('#635343'),
    [x, y, 0],
    [
      [0, 0],
      [0.08, 0],
      [0.12, 0.026],
      [0.154, 0.079],
      [0.151, 0.082],
      [0.131, 0.058],
      [0.09, 0.025],
      [0, 0.021],
    ],
  )
  for (let i = 0; i < 6; i++) {
    const dx = i < 5 ? 0.076 * Math.cos((i * tau) / 5) : 0
    const z = i < 5 ? 0.076 * Math.sin((i * tau) / 5) : 0
    const dy = i < 5 ? 0.078 : 0.124
    b.oval(
      ['#b85227', '#96883a', '#a4a34d', '#cc7235', '#90a046', '#c7b658'][i],
      [x + dx, y + dy, z],
      [0.079, 0.075, 0.081],
      undefined,
      18,
    )
    b.rod('#734d29', [x + dx, y + dy + 0.034, z], [x + dx + 0.003, y + dy + 0.049, z], 0.002)
    if (i % 2)
      b.oval(
        '#526436',
        [x + dx + 0.019, y + dy + 0.044, z + 0.002],
        [0.042, 0.003, 0.018],
        [0.3, i * 0.1, 0.24],
        8,
      )
  }
}

export function island(b: Model) {
  const { w, d, h } = b
  const quartz = stone(b.tint('#f5f1e7'))
  b.shadow(w + 0.31, d + 0.18, 0.31)
  b.box(walnut, [0, 0.089, -0.087], [w - 0.151, 0.178, d - 0.241])
  b.box(oak(), [0, 0.493, -0.092], [w - 0.103, 0.816, d - 0.185])
  for (let i = 0; i < 34; i++) {
    b.box(oak('#b79a7c'), [(i - 16.5) * 0.041, 0.49, 0.161], [0.018, 0.796, 0.012])
  }
  for (const side of sides) b.box(quartz, [side * (w / 2 - 0.025), h / 2, 0], [0.05, h, d], 0.006)
  b.box(quartz, [0, h - 0.024, 0], [w, 0.048, d], 0.007)
  fruitBowl(b, -0.343, h)
  mug(b, [0.49, h, 0.076], '#738373')
}

function placeSetting(b: Model, x: number, z: number, side = 0) {
  b.cylinder(wool('#dbcaaf'), [x, 0.752, z], 0.179, 0.004, 0.179, undefined, 40)
  b.vessel(
    ceramic('#f6f3ea'),
    [x, 0.754, z],
    [
      [0, 0],
      [0.082, 0],
      [0.12, 0.013],
      [0.127, 0.024],
      [0.119, 0.024],
      [0.078, 0.008],
      [0, 0.008],
    ],
  )
  const at = (u: number, y: number, v: number): Triple =>
    side ? [x + side * v, y, z - side * u] : [x + u, y, z + v]
  const rotation: Triple = [0, (side * Math.PI) / 2, 0]
  const silver = metal('#c9c6bf')
  for (const n of sides) {
    b.rod(silver, at(0.143 * n, 0.758, 0.086), at(0.143 * n, 0.758, -0.025), 0.004, 0.005)
  }
  b.box(silver, at(0.141, 0.758, -0.056), [0.014, 0.003, 0.075], 0.001, rotation)
  b.box(silver, at(-0.143, 0.759, -0.035), [0.024, 0.003, 0.029], 0.001, rotation)
  for (const u of [-0.152, -0.146, -0.14, -0.134]) {
    b.rod(silver, at(u, 0.759, -0.049), at(u, 0.764, -0.085), 0.0015, 0.0008)
  }
  b.box(fabric('#92a093'), [x, 0.771, z], [0.083, 0.014, 0.156], 0.004, rotation)
  b.box(metal('#b89b65'), at(0, 0.772, 0.012), [0.087, 0.018, 0.017], 0.005, rotation)
  const glassX = side === 0 ? x + (x > 0 ? -0.118 : 0.118) : x - side * 0.239
  const glassZ = side === 0 ? -0.014 : -0.232
  b.vessel(
    glass,
    [glassX, 0.751, glassZ],
    [
      [0, 0],
      [0.034, 0],
      [0.041, 0.117],
      [0.038, 0.117],
      [0.031, 0.009],
      [0, 0.009],
    ],
    28,
  )
  b.shadow(0.114, 0.114, 0.14, glassX, glassZ, 0.752)
}

export function diningTable(b: Model) {
  const { w, d, h } = b
  const finish = oak(b.tint('#f6e5ca'))
  b.shadow(w + 0.21, d + 0.2, 0.156)
  b.box(finish, [0, h - 0.024, 0], [w, 0.048, d], 0.021)
  for (const i of sides) {
    b.cylinder(finish, [i * 0.415, 0.352, 0], 0.132, 0.704, 0.152, undefined, 28)
    b.shadow(0.441, 0.441, 0.35, i * 0.415)
    placeSetting(b, i * 0.604, -0.128, i)
  }
  for (const x of [-0.47, 0, 0.47]) placeSetting(b, x, 0.206)
  bouquet(b, [0, h, -0.152])
}

function roundTable(b: Model, wood: Paint, slab: Paint) {
  const { w, d, h } = b
  b.shadow(w * 1.08, d * 1.08)
  b.cylinder(wood, [0, h / 2 - 0.018, 0], d * 0.18, h - 0.036, d * 0.32)
  b.oval(slab, [0, h - 0.029, 0], [w, 0.058, d], undefined, 32)
}

export function coffeeTable(b: Model) {
  roundTable(b, walnut, stone(b.tint('#f0e5d9')))
  books(b, [-0.107, b.h - 0.003, 0.025])
  mug(b, [0.172, b.h - 0.006, -0.04], '#8f9d8b')
}

export function sideTable(b: Model) {
  roundTable(b, metal(), oak(b.tint('#d1ad8e')))
  mug(b, [-0.094, b.h - 0.003, 0.011])
}
