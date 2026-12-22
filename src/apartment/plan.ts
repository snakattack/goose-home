import type { Opening, Point, Rect, Room, Wall } from './types'

// plan_1 rotated 90° counterclockwise to match plan_2. The origin is the inside
// corner of the first child's room. Areas are the labels from plan_2, not surveys.
export const rooms: Room[] = [
  {
    id: 'boy',
    name: 'Детская сына',
    area: 11,
    rects: [
      [0, 0, 3670, 2820],
      [3670, 0, 4190, 1590],
    ],
    label: { x: 1900, z: 1440 },
    spawn: { x: 3000, z: 1830 },
    yaw: 292,
    lookDown: 7,
  },
  {
    id: 'living',
    name: 'Кухня-гостиная',
    area: 24.85,
    rects: [[0, 2900, 5980, 7070]],
    label: { x: 3120, z: 4970 },
    spawn: { x: 4190, z: 6970 },
    yaw: 316,
  },
  {
    id: 'girl',
    name: 'Детская дочери',
    area: 10.6,
    rects: [[0, 7150, 3590, 10120]],
    label: { x: 1800, z: 8640 },
    spawn: { x: 2830, z: 8130 },
    yaw: 245,
    lookDown: 5,
  },
  {
    id: 'laundry',
    name: 'Прачечная',
    area: 2.62,
    rects: [[4290, 0, 5980, 1570]],
    label: { x: 5135, z: 835 },
    spawn: { x: 5130, z: 1350 },
    yaw: 23,
    lookDown: 24,
  },
  {
    id: 'hall',
    name: 'Коридор',
    area: 2.73,
    rects: [
      [3750, 1690, 4190, 2820],
      [4190, 1670, 5980, 2820],
    ],
    label: { x: 4810, z: 2240 },
    spawn: { x: 4190, z: 2260 },
    yaw: 168,
  },
  {
    id: 'shower',
    name: 'Санузел',
    area: 2.83,
    rects: [[6490, 0, 8310, 1570]],
    label: { x: 7400, z: 815 },
    spawn: { x: 7810, z: 1350 },
    yaw: 310,
    lookDown: 15,
  },
  {
    id: 'bedroom',
    name: 'Спальня',
    area: 14.15,
    rects: [
      [6490, 1670, 8410, 3390],
      [8410, 0, 11650, 3390],
    ],
    label: { x: 10030, z: 1760 },
    spawn: { x: 8310, z: 2390 },
    yaw: 56,
    lookDown: 3,
  },
  {
    id: 'balcony',
    name: 'Лоджия',
    area: 3.37,
    rects: [[12160, 0, 13200, 3250]],
    label: { x: 12680, z: 1630 },
    spawn: { x: 12680, z: 1330 },
    yaw: 132,
  },
  {
    id: 'bath',
    name: 'Ванная',
    area: 3.9,
    rects: [[3690, 8400, 5980, 10120]],
    label: { x: 4835, z: 9260 },
    spawn: { x: 4800, z: 8620 },
    yaw: 165,
    lookDown: 16,
  },
  {
    id: 'entry',
    name: 'Прихожая',
    area: 8.29,
    rects: [
      [3690, 7150, 6490, 8300],
      [6490, 7150, 8330, 9890],
    ],
    label: { x: 6480, z: 7740 },
    spawn: { x: 7370, z: 8060 },
    yaw: 276,
  },
]

type Range = [number, number]

// Specify faces from the dimension chains, so two adjoining partitions share
// their boundary even when their thicknesses differ.
function wall(
  id: string,
  axis: Wall['axis'],
  [start, end]: Range,
  [near, far]: Range,
  kind: 'exterior' | 'partition' | 'structural',
  openings?: Opening[],
): Wall {
  return {
    id,
    axis,
    start,
    end,
    at: (near + far) / 2,
    thickness: far - near,
    exterior: kind === 'exterior',
    editable: kind === 'partition',
    openings,
  }
}

function door(
  id: Room['id'],
  start: number,
  end: number,
  hinge: 'start' | 'end',
  swing: 1 | -1,
  kind: 'door' | 'balcony' | 'entrance' = 'door',
): Opening {
  return { id, kind, start, end, hinge, swing }
}

export const walls: Wall[] = [
  wall('north', 'x', [-510, 12160], [-380, 0], 'exterior'),
  wall(
    'west',
    'z',
    [0, 10120],
    [-510, 0],
    'exterior',
    [660, 3120, 5580, 8040].map((start) => ({
      id: `window-${start}`,
      kind: 'window',
      start,
      end: start + 1410,
    })),
  ),
  wall('south', 'x', [-510, 6490], [10120, 10500], 'exterior'),
  wall('entrance', 'x', [6490, 8480], [9890, 10270], 'exterior', [
    door('entry', 6580, 7590, 'start', 1, 'entrance'),
  ]),
  wall('entry-end', 'z', [7150, 9890], [8330, 8480], 'exterior'),
  wall('entry-side', 'x', [6490, 8480], [7000, 7150], 'exterior'),
  wall('bedroom-side', 'x', [6490, 12160], [3390, 3770], 'exterior'),
  wall('bedroom-end', 'z', [0, 3390], [11650, 12160], 'exterior', [
    { id: 'balcony-window', kind: 'window', start: 310, end: 930 },
    door('balcony', 930, 1720, 'start', -1, 'balcony'),
  ]),
  wall('balcony-north', 'x', [12160, 13350], [-150, 0], 'exterior'),
  wall('balcony-south', 'x', [12160, 13350], [3250, 3390], 'exterior'),
  wall('balcony-end', 'z', [0, 3250], [13200, 13350], 'exterior', [
    { id: 'balcony-glazing', kind: 'window', start: 40, end: 3210 },
  ]),

  wall('spine', 'z', [0, 7150], [5980, 6490], 'structural', [
    door('bedroom', 1820, 2730, 'end', 1),
  ]),
  wall('entry-pier', 'z', [8300, 10120], [5980, 6490], 'structural'),

  wall('living-north', 'x', [0, 5980], [2820, 2900], 'partition', [
    { id: 'to-hall', kind: 'passage', start: 3670, end: 4770 },
  ]),
  wall('living-south', 'x', [0, 5980], [7070, 7150], 'partition', [
    { id: 'to-entry', kind: 'passage', start: 3670, end: 4770 },
  ]),
  wall('boy-door', 'z', [1590, 2820], [3670, 3750], 'partition', [
    door('boy', 1790, 2700, 'end', -1),
  ]),
  wall('boy-return', 'x', [3750, 4190], [1590, 1690], 'partition'),
  wall('laundry-side', 'z', [0, 1670], [4190, 4290], 'partition'),
  wall('laundry-door', 'x', [4290, 5980], [1570, 1670], 'partition', [
    // Fold back against the hall wall to keep both the laundry and the aisle clear.
    { ...door('laundry', 4890, 5700, 'start', 1), maxAngle: 165 },
  ]),
  wall('shower-side', 'z', [0, 1670], [8310, 8410], 'partition'),
  wall('shower-door', 'x', [6490, 8310], [1570, 1670], 'partition', [
    door('shower', 7420, 8230, 'end', -1),
  ]),
  wall('girl-door', 'z', [7150, 10120], [3590, 3690], 'partition', [
    door('girl', 7270, 8180, 'start', -1),
  ]),
  wall('bath-door', 'x', [3690, 5980], [8300, 8400], 'partition', [
    door('bath', 4360, 5170, 'start', 1),
  ]),
]

export const planBounds: Rect = [-510, -380, 13350, 10500]

export function wallPoint(wall: Wall, along: number, offset = 0): Point {
  const across = wall.at + offset
  return wall.axis === 'x' ? { x: along, z: across } : { x: across, z: along }
}

export const jambWidth = 35
export const doorThickness = 36

export function doorAngle(opening: Opening) {
  return ((opening.maxAngle ?? 90) * Math.PI) / 180
}

// The rendered leaf, collision segment and plan symbol all use this pivot.
export function doorPose(wall: Wall, opening: Opening, ratio: number) {
  const angle = Math.max(0, Math.min(1, ratio)) * doorAngle(opening)
  const width = opening.end - opening.start - 2 * jambWidth
  const sign = opening.hinge === 'end' ? -1 : 1
  const swing = opening.swing ?? 1
  const pivot = sign > 0 ? opening.start + jambWidth : opening.end - jambWidth
  const offset = swing * ((wall.thickness - doorThickness) / 2)
  return {
    hinge: wallPoint(wall, pivot, offset),
    tip: wallPoint(
      wall,
      pivot + sign * width * Math.cos(angle),
      offset + swing * width * Math.sin(angle),
    ),
  }
}

const thresholds = walls.flatMap((wall) =>
  (wall.openings ?? [])
    .filter((o) => o.kind !== 'window')
    .map((opening) => ({
      wall,
      opening,
      room: rooms.find(({ id }) => id === (opening.kind === 'passage' ? 'living' : opening.id)),
    })),
)

export function roomAt(x: number, z: number): Room | undefined {
  const room = rooms.find(({ rects }) =>
    rects.some(([l, t, r, b]) => x >= l && x <= r && z >= t && z <= b),
  )
  if (room) return room
  return thresholds.find(({ wall, opening }) => {
    const along = wall.axis === 'x' ? x : z
    const across = wall.axis === 'x' ? z : x
    return (
      along >= opening.start &&
      along <= opening.end &&
      Math.abs(across - wall.at) <= wall.thickness / 2
    )
  })?.room
}
