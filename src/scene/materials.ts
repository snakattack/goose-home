import {
  Color,
  FrontSide,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  Vector2,
  type Texture,
} from 'three'
import { assetURL } from '../assets'

const surfaces = {
  floor: { file: 'herringbone_parquet', repeat: 1, normal: 0.44, roughness: 0.76 },
  oak: { file: 'white_oak_veneer', repeat: 1, normal: 0.33, roughness: 0.77 },
  tile: { file: 'interior_tiles', repeat: 0.4, normal: 0.48, roughness: 0.46 },
  fabric: { file: 'cotton_jersey', repeat: 2, normal: 0.7, roughness: 0.94 },
  wool: { file: 'poly_wool_herringbone', repeat: 1.35, normal: 0.8, roughness: 0.94 },
  boucle: { file: 'wool_boucle', repeat: 1.25, normal: 0.78, roughness: 0.95 },
  plaster: { file: 'white_plaster_02', repeat: 1, normal: 0.18, roughness: 0.9 },
  stone: { file: 'marble_01', repeat: 0.7, normal: 0.4, roughness: 0.62 },
}

export type Finish = keyof typeof surfaces
export type Quality = 'mobile' | 'standard' | 'high'
export const floorFinishes = {
  floor: 'Паркет',
  oak: 'Дуб',
  tile: 'Плитка',
  stone: 'Мрамор',
} as const

// Balance the colour of each scanned weave in linear light before applying a tint.
const balance: Partial<Record<Finish, Color>> = {
  fabric: new Color(1.72, 2.22, 2.68),
  wool: new Color(4.44, 4.64, 4.87),
  boucle: new Color(4.93, 5.12, 5.35),
}

// Share GPU resources between construction batches, movable furniture and design variants.
export class Materials {
  private loader = new TextureLoader()
  private cache = new Map<string, MeshStandardMaterial>()
  private textures = new Map<string, Texture>()
  private quality: Quality
  private redraw: () => void

  constructor(quality: Quality, redraw: () => void) {
    this.quality = quality
    this.redraw = redraw
  }

  private texture(finish: Finish, channel: 'diff' | 'nor_gl' | 'arm') {
    const resolution =
      finish === 'floor' && channel === 'diff'
        ? { mobile: 1, standard: 2, high: 4 }[this.quality]
        : 1
    const path = `${surfaces[finish].file}_${channel}_${resolution}k.jpg`
    let texture = this.textures.get(path)
    if (!texture) {
      texture = this.loader.load(assetURL('textures/' + path), this.redraw)
      if (channel === 'diff') texture.colorSpace = SRGBColorSpace
      texture.wrapS = texture.wrapT = RepeatWrapping
      texture.repeat.setScalar(surfaces[finish].repeat)
      texture.anisotropy = this.quality === 'mobile' ? 2 : 8
      this.textures.set(path, texture)
    }
    return texture
  }

  private get(key: string, build: () => MeshStandardMaterial) {
    let mat = this.cache.get(key)
    if (!mat) {
      mat = build()
      mat.userData.shared = true
      this.cache.set(key, mat)
    }
    return mat
  }

  solid(color: string, roughness = 0.68, metalness = 0) {
    return this.get(
      `${color}-${roughness}-${metalness}`,
      () => new MeshStandardMaterial({ color, roughness, metalness }),
    )
  }

  finish(name: Finish, color = '#ffffff') {
    const mobile = this.quality === 'mobile'
    if (mobile && balance[name]) name = 'fabric'
    return this.get(`${name}-${color}`, () => {
      const arm = name === 'floor' || name === 'stone' || name === 'oak'
      const diffuse = this.texture(name, 'diff')
      const weave = balance[name]
      const surface = surfaces[name]
      const parameters = {
        color,
        // Keep the fibre relief of the checked bouclé without imposing its dye on the furniture.
        map: name === 'plaster' ? null : name === 'boucle' ? this.texture('wool', 'diff') : diffuse,
        aoMap: name === 'plaster' || name === 'boucle' ? diffuse : null,
        aoMapIntensity: name === 'boucle' ? 0.16 : 0.1,
        roughness: surface.roughness,
        roughnessMap: arm ? this.texture(name, 'arm') : null,
        normalMap: mobile ? null : this.texture(name, 'nor_gl'),
        normalScale: new Vector2().setScalar(surface.normal),
      }
      const mat =
        weave && !mobile
          ? new MeshPhysicalMaterial({
              ...parameters,
              sheen: 0.14,
              sheenColor: 0xfff5e8,
              sheenRoughness: 0.83,
            })
          : new MeshStandardMaterial(parameters)
      if (weave) mat.color.multiply(weave)
      // Stop sunlight at the outside face so PCF filtering cannot light the inner corner.
      if (name === 'plaster') mat.shadowSide = FrontSide
      if (name === 'floor') mat.color.setRGB(1.3, 1.46, 1.72)
      return mat
    })
  }

  dispose() {
    this.textures.forEach((texture) => texture.dispose())
    this.cache.forEach((mat) => mat.dispose())
  }
}
