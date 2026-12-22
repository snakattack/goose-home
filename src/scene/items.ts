import { Box3, Group, Mesh, MeshStandardMaterial, Vector3, type Object3D } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { assetURL } from '../assets'
import { spec } from '../editor/design'
import { applyFurnitureTransform, createFurniture, furnitureCutKey } from '../furniture/build'
import type { FurnitureItem, FurnitureKind } from '../furniture/types'
import type { Materials } from './materials'

const models: Partial<Record<FurnitureKind, string>> = {
  ficus: 'potted_plant_02',
  lounge: 'modern_arm_chair_01',
  loveseat: 'sofa_02',
}
const cache = new Map<string, Promise<Group>>()

function load(name: string) {
  let model = cache.get(name)
  if (!model) {
    model = new GLTFLoader().loadAsync(assetURL('models/' + name + '.glb')).then(({ scene }) => {
      scene.traverse((obj) => {
        if (obj instanceof Mesh) {
          obj.geometry.userData.shared = true
          obj.castShadow = obj.receiveShadow = true
          obj.material.userData.shared = true
        }
      })
      return scene
    })
    cache.set(name, model)
  }
  return model
}

export function release(group: Object3D) {
  group.removeFromParent()
  group.traverse((obj) => {
    if (!(obj instanceof Mesh)) return
    if (!obj.geometry.userData.shared) obj.geometry.dispose()
    if (!obj.material.userData.shared) obj.material.dispose()
  })
}

async function fromGLB(name: string, item: FurnitureItem) {
  const group = (await load(name)).clone()
  const bounds = new Box3().setFromObject(group)
  const size = bounds.getSize(new Vector3())
  const center = bounds.getCenter(new Vector3())
  const { width, depth, height } = spec(item)
  const scale = new Vector3(item.width ?? width, height, item.depth ?? depth)
    .divide(size)
    .multiplyScalar(0.001)
  group.scale.multiply(scale)
  group.position.set(-center.x, -bounds.min.y, -center.z).multiply(scale)
  if (item.color)
    group.traverse((obj) => {
      if (obj instanceof Mesh && obj.material instanceof MeshStandardMaterial) {
        const mat = obj.material.clone()
        mat.userData.shared = false
        mat.color.set(item.color!)
        obj.material = mat
      }
    })
  return group
}

export class Items {
  readonly group = new Group()
  private entries = new Map<string, { item: FurnitureItem; mesh: Group; cut: number }>()
  private redraw: () => void

  constructor(redraw: () => void) {
    this.redraw = redraw
  }

  clear() {
    this.entries.forEach(({ mesh }) => release(mesh))
    this.entries.clear()
  }

  move(item: FurnitureItem) {
    const entry = this.entries.get(item.id)
    if (entry) applyFurnitureTransform(entry.mesh, item)
  }

  sync(items: FurnitureItem[], materials: Materials, cutHeight?: number) {
    const live = new Set(items.map((i) => i.id))
    for (const [id, entry] of this.entries) {
      if (!live.has(id)) {
        release(entry.mesh)
        this.entries.delete(id)
      }
    }
    for (const item of items) {
      const entry = this.entries.get(item.id)
      const prev = entry?.item
      const cut = furnitureCutKey(item.kind, cutHeight)
      if (
        entry &&
        entry.cut === cut &&
        prev &&
        prev.kind === item.kind &&
        prev.width === item.width &&
        prev.depth === item.depth &&
        prev.color === item.color
      ) {
        entry.item = item
        this.move(item)
        continue
      }
      if (entry) release(entry.mesh)
      const mesh = new Group()
      mesh.userData.itemId = item.id
      const initial = createFurniture(item, materials, cutHeight)
      mesh.add(initial)
      this.entries.set(item.id, { mesh, item, cut })
      this.group.add(mesh)
      this.move(item)
      const model = models[item.kind]
      if (model)
        void fromGLB(model, item)
          .then((object) => {
            if (!mesh.parent) {
              release(object)
              return
            }
            release(initial)
            mesh.add(object)
            this.redraw()
          })
          .catch(() => {
            /* The locally built model remains usable if the GLB is unavailable. */
          })
    }
  }
}
