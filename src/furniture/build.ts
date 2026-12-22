import { MathUtils, type Group } from 'three'
import type { Materials } from '../scene/materials'
import { bath, laundry, shower, toilet, vanity } from './bathroom'
import { desk, dresser, entry, nightstand, tvConsole, wardrobe } from './cabinetry'
import { catalog } from './catalog'
import { art, curtain, pendant, plant, rug } from './decor'
import { coffeeTable, diningTable, island, kitchen, sideTable } from './kitchen'
import { Model } from './model'
import type { FurnitureItem, FurnitureKind, FurnitureSpec } from './types'
import { armchair, bed, chair, ottoman, sofa } from './upholstery'

export { setFurnitureLighting } from './model'

const builders: Record<FurnitureKind, (b: Model) => void> = {
  bedSingle: (b) => bed(b, false),
  bedDouble: (b) => bed(b, true),
  diningChair: (b) => chair(b, 'dining'),
  chair: (b) => chair(b, 'desk'),
  stool: (b) => chair(b, 'stool'),
  ficus: plant,
  lounge: armchair,
  loveseat: sofa,
  armchair,
  ottoman,
  sofa,
  wardrobe,
  nightstand,
  desk,
  dresser,
  tvConsole,
  entry,
  coffeeTable,
  diningTable,
  island,
  kitchen,
  sideTable,
  vanity,
  toilet,
  shower,
  bath,
  laundry,
  plant,
  rug,
  curtain,
  art,
  pendant,
}

const sections: Partial<Record<FurnitureKind, number>> = {
  wardrobe: 1060,
  kitchen: 968,
  tvConsole: 1140,
  laundry: 920,
  vanity: 1030,
  shower: 1060,
  entry: 1030,
}

// The three externally loaded models use local geometry until their assets arrive.
const fallback: Partial<Record<FurnitureKind, FurnitureSpec>> = {
  ficus: catalog.plant,
  lounge: catalog.armchair,
  loveseat: catalog.sofa,
}

// Only these objects straddle the section. Switching once as the slider passes
// the top of the piece avoids rebuilding the whole room for every pixel moved.
export function furnitureCutKey(kind: FurnitureKind, cutHeight?: number): number {
  if (cutHeight === undefined || cutHeight >= catalog[kind].height) return 0
  return sections[kind] ?? 0
}

export function createFurniture(
  item: FurnitureItem,
  materials: Materials,
  cutHeight?: number,
): Group {
  const spec = catalog[item.kind]
  const base = fallback[item.kind] ?? spec
  const width = item.width ?? spec.width
  const depth = item.depth ?? spec.depth
  // Keep the cabinet bay count proportional and vanity mirrors circular.
  // Other fittings scale together with the object.
  let modelWidth = base.width
  if (item.kind === 'wardrobe') modelWidth = Math.max(width, 800)
  if (item.kind === 'vanity') modelWidth = Math.max(width, 530)
  const seed = [...item.id].reduce((sum, char, index) => sum + char.charCodeAt(0) * (index + 1), 0)
  const model = new Model(
    modelWidth / 1000,
    base.depth / 1000,
    (furnitureCutKey(item.kind, cutHeight) || base.height) / 1000,
    item.color,
    seed,
  )
  builders[item.kind](model)
  const group = model.build(materials)
  group.userData.kind = item.kind
  group.scale.set(width / modelWidth, spec.height / base.height, depth / base.depth)
  group.name = spec.name
  return group
}

export function applyFurnitureTransform(group: Group, item: FurnitureItem) {
  group.position.set(item.x / 1000, 0, item.z / 1000)
  group.rotation.y = -MathUtils.degToRad(item.rotation)
}
