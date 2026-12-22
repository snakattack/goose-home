// Dimensions and all plan coordinates are millimetres. The 3D view alone uses metres.
export const heights = { ceiling: 2700, door: 2100, sill: 800, window: 1500, eye: 1650 }

export type Point = { x: number; z: number }
export type Rect = [left: number, top: number, right: number, bottom: number]

export type RoomId =
  | 'boy'
  | 'girl'
  | 'living'
  | 'bedroom'
  | 'balcony'
  | 'laundry'
  | 'shower'
  | 'bath'
  | 'entry'
  | 'hall'

export interface Room {
  id: RoomId
  name: string
  area: number
  rects: Rect[]
  label: Point
  spawn: Point
  /** Initial look direction, clockwise from the top of the plan. */
  yaw: number
  /** Initial downward view in degrees for compact rooms. */
  lookDown?: number
}

export interface Opening {
  id: string
  kind: 'window' | 'door' | 'passage' | 'entrance' | 'balcony'
  start: number
  end: number
  hinge?: 'start' | 'end'
  swing?: 1 | -1
  /** Full opening angle in degrees. Standard doors open 90°. */
  maxAngle?: number
}

export interface Wall {
  id: string
  axis: 'x' | 'z'
  start: number
  end: number
  at: number
  thickness: number
  exterior?: boolean
  editable?: boolean
  openings?: Opening[]
}
