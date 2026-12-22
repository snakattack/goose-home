import {
  BoxGeometry,
  CylinderGeometry,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type BufferGeometry,
  type Group,
  type Material,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Rect, Wall } from './types'

// All parts are specified in plan millimetres and converted only when batched.
export function strip(
  wall: Wall,
  start = wall.start,
  end = wall.end,
  near = -wall.thickness / 2,
  far = wall.thickness / 2,
): Rect {
  const a = wall.at + near
  const b = wall.at + far
  return wall.axis === 'x' ? [start, a, end, b] : [a, start, b, end]
}

// Positive distances are measured out from the selected wall face.
export function onFace(
  wall: Wall,
  start: number,
  end: number,
  side: number,
  from: number,
  to: number,
): Rect {
  const face = (side * wall.thickness) / 2
  return strip(wall, start, end, face + (side > 0 ? from : -to), face + (side > 0 ? to : -from))
}

// A hidden end face can bleed through a shared edge at oblique MSAA samples.
// Clip only strips covered all the way across. This preserves window reveals,
// and leaves a clean end on a return wall when a partition is removed.
export function trimJoints(panels: BoxGeometry[]) {
  const bounds = panels.map((panel) => {
    panel.computeBoundingBox()
    return panel.boundingBox!
  })
  for (const [i, box] of panels.entries()) {
    const { min, max } = bounds[i]
    const { position, normal, uv } = box.attributes
    for (const axis of ['x', 'z'] as const) {
      const along = axis === 'x' ? 'z' : 'x'
      const component = axis === 'x' ? 0 : 2
      for (const sign of [-1, 1]) {
        const plane = sign < 0 ? min[axis] : max[axis]
        let start = min[along],
          end = max[along],
          low = min.y,
          high = max.y
        for (const neighbor of bounds) {
          const { min: a, max: b } = neighbor
          if ((sign < 0 ? b[axis] : a[axis]) !== plane) continue
          if (a[along] <= start && b[along] >= end) {
            if (a.y <= low) low = Math.max(low, b.y)
            if (b.y >= high) high = Math.min(high, a.y)
          } else if (a.y <= low && b.y >= high) {
            if (a[along] <= start) start = Math.max(start, b[along])
            if (b[along] >= end) end = Math.min(end, a[along])
          }
        }
        if (start === min[along] && end === max[along] && low === min.y && high === max.y) continue
        const onFace = (index: number) => normal.getComponent(index, component) === sign
        if (end <= start || high <= low) {
          box.setIndex([...box.index!.array].filter((index) => !onFace(index)))
          continue
        }
        for (let index = 0; index < position.count; index++) {
          if (!onFace(index)) continue
          const x = Math.min(end, Math.max(start, position.getComponent(index, 2 - component)))
          const y = Math.min(high, Math.max(low, position.getY(index)))
          position.setComponent(index, 2 - component, x)
          position.setY(index, y)
          uv.setXY(index, (axis === 'x' ? -x * sign : x) / 1000, y / 1000)
        }
      }
    }
  }
}

export class Parts {
  private batches = new Map<Material, BufferGeometry[]>()

  add(material: Material, geometry: BufferGeometry) {
    const batch = this.batches.get(material) ?? []
    batch.push(geometry)
    this.batches.set(material, batch)
  }

  box(
    material: Material,
    [l, t, r, b]: Rect,
    low: number,
    high: number,
    textureSize = 1000,
    bevel = 0,
  ) {
    if (high <= low || r <= l || b <= t) return
    const box = bevel
      ? new RoundedBoxGeometry(r - l, high - low, b - t, 1, bevel)
      : new BoxGeometry(r - l, high - low, b - t)
    // RoundedBoxGeometry is non-indexed. Batches require a common index format.
    if (!box.index) box.setIndex([...Array(box.attributes.position.count).keys()])
    box.translate((l + r) / 2, (low + high) / 2, (t + b) / 2)
    // World-aligned coordinates preserve the pattern through adjacent rooms,
    // cut walls and the narrow thresholds under doors.
    if (
      material instanceof MeshStandardMaterial &&
      (material.map || material.normalMap || material.aoMap)
    ) {
      const { position, normal, uv } = box.attributes
      for (let i = 0; i < position.count; i++) {
        const x = position.getX(i)
        const z = position.getZ(i)
        const nx = normal.getX(i)
        const ny = normal.getY(i)
        const u = nx ? -z * nx : x
        const v = ny ? -z * ny : position.getY(i)
        uv.setXY(i, u / textureSize, v / textureSize)
      }
    }
    this.add(material, box)
    return box
  }

  cylinder(
    material: Material,
    axis: 'x' | 'y' | 'z',
    radius: number,
    length: number,
    x: number,
    y: number,
    z: number,
  ) {
    const shape = new CylinderGeometry(radius, radius, length, 20)
    if (axis === 'x') shape.rotateZ(Math.PI / 2)
    if (axis === 'z') shape.rotateX(Math.PI / 2)
    this.add(material, shape.translate(x, y, z))
  }

  // Keep a separate batch only when it moves or needs its own picking ID.
  flush(group: Group, userData: Record<string, string> = {}) {
    for (const [material, parts] of this.batches) {
      const geometry = parts.length === 1 ? parts[0] : mergeGeometries(parts)
      geometry.scale(0.001, 0.001, 0.001)
      const mesh = new Mesh(geometry, material)
      mesh.castShadow = !material.transparent && !(material instanceof MeshBasicMaterial)
      mesh.receiveShadow = mesh.castShadow
      mesh.userData = { ...userData }
      group.add(mesh)
    }
    this.batches.clear()
  }
}

// A small, fixed palette shared across rebuilds. Never tint these per room.
function ink(color: string) {
  return new MeshBasicMaterial({ color, toneMapped: false })
}

export const palette = {
  wall: ink('#3b3937'),
  line: ink('#645e57'),
  arc: ink('#a69d90'),
  paper: ink('#faf8f3'),
  ceramic: ink('#ebe8e1'),
  pane: ink('#c5d8d8'),
  glass: new MeshStandardMaterial({
    color: '#c3dce3',
    roughness: 0.14,
    metalness: 0.13,
    transparent: true,
    opacity: 0.11,
    depthWrite: false,
  }),
  lamp: new MeshStandardMaterial({ color: '#fff8ea', emissive: '#ffdda6', emissiveIntensity: 1.8 }),
}
for (const material of Object.values(palette)) material.userData.shared = true
