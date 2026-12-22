import type { catalog } from './catalog'
export type FurnitureKind = keyof typeof catalog

export interface FurnitureItem {
  id: string
  kind: FurnitureKind
  x: number
  z: number
  /** Clockwise degrees, front faces +Z at zero. */
  rotation: number
  color?: string
  width?: number
  depth?: number
}

export interface FurnitureSpec {
  name: string
  width: number
  depth: number
  height: number
  decor?: boolean
  passable?: boolean
  overhead?: boolean
}
