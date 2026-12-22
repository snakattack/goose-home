import { BoxGeometry, Group, RingGeometry } from 'three'
import type { Materials } from '../scene/materials'
import { Parts, onFace, palette, strip } from './parts'
import { doorAngle, doorPose, doorThickness, jambWidth } from './plan'
import { heights, type Opening, type Wall } from './types'

function angle({ hinge, tip }: ReturnType<typeof doorPose>) {
  return Math.atan2(hinge.z - tip.z, tip.x - hinge.x)
}

function planDoor(parts: Parts, wall: Wall, opening: Opening, height: number) {
  const open = doorPose(wall, opening, 1)
  const { x, z } = open.hinge
  const radius = opening.end - opening.start - 2 * jambWidth
  const from = angle(doorPose(wall, opening, 0))
  const to = angle(open)
  const start = Math.sin(to - from) < 0 ? to : from
  const arc = new RingGeometry(radius - 7, radius + 7, 32, 1, start, doorAngle(opening))
  parts.add(palette.arc, arc.rotateX(-Math.PI / 2).translate(x, height - 5, z))
  const leaf = new BoxGeometry(radius, 6, doorThickness)
  leaf
    .translate(radius / 2, 0, 0)
    .rotateY(to)
    .translate(x, height, z)
  parts.add(palette.line, leaf)
}

function casing(parts: Parts, materials: Materials, wall: Wall, opening: Opening) {
  const { start, end } = opening
  const trim = materials.solid('#f1ece3')
  const seal = materials.solid('#817768')
  const head = heights.door - jambWidth
  const swing = opening.swing ?? 1
  const clearStart = start + jambWidth,
    clearEnd = end - jambWidth

  // A rebate just behind the closed leaf keeps the opposite jamb visible.
  for (const [a, b, y] of [
    [clearStart, clearStart + 12, 0],
    [clearEnd - 12, clearEnd, 0],
    [clearStart + 12, clearEnd - 12, head - 12],
  ]) {
    const behind = -doorThickness
    parts.box(trim, onFace(wall, a, b, swing, behind - 17, behind - 3), y, head)
    parts.box(seal, onFace(wall, a, b, swing, behind - 3, behind), y, head)
  }
  // The glazed door and adjacent window share a single mullion.
  if (opening.kind === 'balcony') return
  for (const side of [-1, 1]) {
    for (const [a, b, y] of [
      [start - 42, start + 17, 0],
      [end - 17, end + 42, 0],
      [start + 17, end - 17, heights.door - 17],
    ]) {
      parts.box(seal, onFace(wall, a, b, side, 0, 7), y, heights.door + 42)
      parts.box(trim, onFace(wall, a, b, side, 7, 17), y, heights.door + 42, 1000, 1.5)
    }
  }
}

function doorLeaf(parts: Parts, materials: Materials, opening: Opening, height: number) {
  const width = opening.end - opening.start - 2 * jambWidth
  const end = width - 3
  const top = Math.min(height, heights.door - jambWidth - 4)
  const d = doorThickness / 2
  const entrance = opening.kind === 'entrance'
  const balcony = opening.kind === 'balcony'
  const skin = entrance ? materials.finish('oak', '#ae8968') : materials.solid('#f1ece3')
  const metal = materials.solid('#443d37', 0.36, 0.55)
  const brass = materials.solid('#b49163', 0.32, 0.42)
  const detailed = height >= heights.door + 42
  const leaf = (x: number, right: number, low: number, high: number) =>
    parts.box(skin, [x, -d, right, d], low, Math.min(top, high))

  if (balcony) {
    leaf(2, 78, 8, top)
    leaf(end - 78, end, 8, top)
    leaf(78, end - 78, 8, 132)
    leaf(78, end - 78, heights.door - 115, top)
    parts.box(palette.glass, [78, -7, end - 78, 7], 132, Math.min(top, heights.door - 115))
    if (detailed) {
      for (const x of [78, end - 84]) {
        parts.box(metal, [x, -9, x + 6, 9], 132, heights.door - 115)
      }
    }
  } else if (detailed) {
    // The decorative panels sit within the nominal thickness used by collision.
    const oak = materials.finish('oak')
    parts.box(skin, [2, 3 - d, end, d - 3], 8, top)
    for (const side of [-1, 1]) {
      const a = side === 1 ? d - 3 : -d
      parts.box(skin, [3, a, end - 129, a + 3], 9, top - 1, 1000, 1.5)
      parts.box(oak, [end - 124, a, end - 1, a + 3], 9, top - 1)
      parts.box(brass, [end - 129, a + 0.5, end - 124, a + 2.5], 9, top - 1)
      if (entrance) {
        for (let x = 58; x < 230; x += 23) {
          parts.box(oak, [x, a + side * 2, x + 10, a + side * 2 + 3], 9, top - 1)
        }
      }
    }
  } else {
    leaf(2, end, 8, top)
  }
  if (entrance && top > 1530) {
    parts.cylinder(brass, 'z', 15, doorThickness + 6, width / 2, 1500, 0)
    parts.cylinder(metal, 'z', 9, doorThickness + 8, width / 2, 1500, 0)
  }

  if (detailed) {
    for (const y of [220, 1040, top - 220]) {
      parts.cylinder(metal, 'y', 6, 88, 1, y, 0)
      parts.cylinder(brass, 'y', 6.5, 3, 1, y, 0)
    }
    parts.box(metal, [end, -10, end + 1, 10], 855, 1040)
    parts.box(brass, [end + 1, -6, end + 3, 6], 993, 1007)
  }

  if (top < 1030) return
  const latch = end - (balcony ? 40 : 65)
  for (const side of [-1, 1]) {
    parts.cylinder(metal, 'z', 25, 8, latch, 1000, side * (d + 4))
    parts.cylinder(metal, 'z', 10, 46, latch, 1000, side * (d + 31))
    parts.cylinder(metal, 'x', 10, 124, latch - 53, 1000, side * (d + 55))
    parts.cylinder(brass, 'x', 10.5, 5, latch - 116, 1000, side * (d + 55))
    if (detailed) parts.cylinder(brass, 'z', 15, 5, latch, 1000, side * (d + 10))
    if (!balcony) {
      parts.cylinder(metal, 'z', 20, 8, latch, 890, side * (d + 4))
      if (detailed) {
        parts.cylinder(brass, 'z', 9, 4, latch, 890, side * (d + 10))
        const z = side * (d + 13)
        parts.box(metal, [latch - 1.5, z - 1, latch + 1.5, z + 1], 884, 896)
      }
    }
  }
}

// The frame stays in the static batch. Door leaves share a coordinate system
// where the hinge is at the origin and the handle always points towards +x.
export function addDoor(
  group: Group,
  parts: Parts,
  materials: Materials,
  wall: Wall,
  opening: Opening,
  height: number,
  plan: boolean,
) {
  const { start, end } = opening
  const frame = plan ? palette.wall : materials.solid('#dad1c3')
  const top = Math.min(heights.door, height)
  const d = wall.thickness / 2 + 3
  for (const edge of [start, end - jambWidth]) {
    parts.box(frame, strip(wall, edge, edge + jambWidth, -d, d), 0, top)
  }
  parts.box(
    frame,
    strip(wall, start + jambWidth, end - jambWidth, -d, d),
    heights.door - jambWidth,
    top,
  )
  if (plan) {
    planDoor(parts, wall, opening, height)
    return
  }
  if (height >= heights.door + 42) casing(parts, materials, wall, opening)

  const pivot = new Group()
  const isEntry = opening.kind === 'entrance'
  const leaf = new Parts()
  doorLeaf(leaf, materials, opening, height)
  if (!isEntry) pivot.userData.doorId = opening.id
  leaf.flush(pivot, pivot.userData)
  const { hinge } = doorPose(wall, opening, 0)
  pivot.position.set(hinge.x * 0.001, 0, hinge.z * 0.001)
  group.add(pivot)
  const setRatio = (ratio: number) => {
    pivot.rotation.y = angle(doorPose(wall, opening, ratio))
  }
  setRatio(isEntry ? 0 : 1)
  if (!isEntry) return setRatio
}
