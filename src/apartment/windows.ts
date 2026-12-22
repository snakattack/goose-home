import type { Material } from 'three'
import type { Materials } from '../scene/materials'
import { Parts, palette, strip } from './parts'
import { wallPoint } from './plan'
import { heights, type Opening, type Wall } from './types'

export function windowExtent(opening: Opening) {
  return opening.id === 'balcony-glazing'
    ? { sill: 160, head: heights.ceiling - 120 }
    : { sill: heights.sill, head: heights.sill + heights.window }
}

export function addWindow(
  parts: Parts,
  materials: Materials,
  wall: Wall,
  opening: Opening,
  height: number,
  plan: boolean,
) {
  const { start, end } = opening
  const { sill, head } = windowExtent(opening)
  if (height <= sill) return

  const glazing = opening.id === 'balcony-glazing'
  const panels = glazing ? 4 : end - start > 1000 ? 2 : 1
  const step = (end - start) / panels
  const inward = wall.id === 'west' ? 1 : -1
  const center = glazing ? 0 : -inward * 65
  const section = (
    mat: Material,
    left: number,
    right: number,
    bottom: number,
    top: number,
    depth: number,
    offset = center,
  ) =>
    parts.box(
      mat,
      strip(wall, left, right, offset - depth / 2, offset + depth / 2),
      bottom,
      Math.min(top, height),
    )

  if (plan) {
    parts.box(palette.paper, strip(wall, start, end), sill, height - 18)
    section(palette.pane, start, end, height - 16, height - 3, 104)
    for (const sign of [-1, 1]) {
      section(palette.line, start, end, height - 12, height, 18, center + sign * 61)
    }
    for (let i = 1; i < panels; i++) {
      const x = start + step * i
      section(palette.line, x - 15, x + 15, height - 3, height, 108)
    }
    return
  }

  const aluminum = materials.solid(glazing ? '#484642' : '#e9e6dd', 0.4, 0.15)
  const rubber = materials.solid('#544e48')
  const metal = materials.solid('#958b7e', 0.4, 0.4)
  const ledge = materials.finish('stone')
  const reach = inward * (wall.thickness / 2 + 36)
  section(
    ledge,
    start - 15,
    end + 15,
    sill,
    sill + 24,
    Math.abs(reach - center),
    (reach + center) / 2,
  )
  section(aluminum, start, end, sill, sill + 64, 80)
  section(aluminum, start, end, head - 60, head, 80)
  section(rubber, start, end, sill + 64, sill + 69, 44)
  section(rubber, start, end, head - 65, head - 60, 44)

  for (let i = 0; i <= panels; i++) {
    const x = start + step * i
    const left = i === 0 ? start : x - (i === panels ? 48 : 31)
    const right = i === panels ? end : x + (i === 0 ? 48 : 31)
    section(aluminum, left, right, sill + 64, head - 60, 80)
    if (i < panels) {
      const next = x + step - (i + 1 === panels ? 48 : 31)
      section(rubber, right, right + 7, sill + 69, head - 65, 44)
      section(rubber, next - 7, next, sill + 69, head - 65, 44)
      section(palette.glass, right + 7, next - 7, sill + 69, head - 65, 12)
    }
  }

  if (glazing) {
    section(aluminum, start, end, 950, 995, 56)
    section(metal, start, end, 1000, 1020, 36, center - 78)
    for (let i = 1; i < panels; i++) {
      const x = start + step * i
      section(metal, x - 11, x + 11, 974, 1000, 60, center - 57)
    }
  } else {
    const lining = materials.solid('#f1ece3')
    const depth = wall.thickness / 2 - inward * center - 40
    const inset = center + inward * (40 + depth / 2)
    section(lining, start, end, head - 16, head, depth, inset)
    for (const edge of [start, end - 16]) {
      section(lining, edge, edge + 16, sill + 24, head - 16, depth, inset)
    }
    // Nested sash and seals give the reveal a step instead of a flat white strip.
    const lip = center + inward * 44
    section(aluminum, start + 24, end - 24, sill + 44, sill + 62, 8, lip)
    section(aluminum, start + 24, end - 24, head - 58, head - 40, 8, lip)
    for (const edge of [start + 24, end - 44]) {
      section(aluminum, edge, edge + 20, sill + 62, head - 58, 8, lip)
    }
    for (const y of [sill + 195, head - 195]) {
      section(metal, start + 25, start + 41, y - 43, y + 43, 18, lip + inward * 13)
    }
    if (height >= 1360) {
      const x = start + step - (panels === 1 ? 30 : 13)
      section(metal, x - 13, x + 13, 1280, 1360, 10, lip)
      section(metal, x - 10, x + 10, 1310, 1330, 42, center + inward * 68)
      const p = wallPoint(wall, x, center + inward * 89)
      parts.cylinder(metal, 'y', 10, 128, p.x, 1264, p.z)
    }
  }
}
