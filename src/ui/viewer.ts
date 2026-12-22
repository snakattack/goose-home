import { heights } from '../apartment/types'
import { rooms } from '../apartment/plan'
import type { Point, Room } from '../apartment/types'
import type { Mode } from '../scene/cameras'
import type { Quality } from '../scene/materials'
import type { World } from '../scene/world'
import { Annotations, area, clampPoint, drawMap, metres } from './annotations'
import { button, el, icon, type SymbolName } from './shell'

const modes: Mode[] = ['cut', 'plan', 'walk']
export const tapTolerance = 6 // CSS pixels
const dayLabel = ['День', 'Вечер']
const qualityLabels = {
  auto: 'Автоматически',
  mobile: 'Мобильное',
  standard: 'Стандартное',
  high: 'Максимальное',
}
type Profile = Quality | 'auto'

export function autoQuality(): Quality {
  if (matchMedia('(pointer: coarse)').matches || innerWidth < 760) return 'mobile'
  return navigator.hardwareConcurrency < 6 ? 'standard' : 'high'
}

export function qualitySetting(): Profile {
  try {
    const value = localStorage.getItem('goose-quality')
    if (value && Object.hasOwn(qualityLabels, value)) return value as Profile
  } catch {
    /* Local storage can be unavailable in private browsing. */
  }
  return 'auto'
}

export function resolve(profile: Profile) {
  return profile === 'auto' ? autoQuality() : profile
}

let timer: number
export function notice(text: string) {
  clearTimeout(timer)
  const node = el('notice')
  node.textContent = text
  node.hidden = false
  timer = window.setTimeout(() => {
    node.hidden = true
  }, 3300)
}

function pressed(id: string, active: boolean) {
  el(id).setAttribute('aria-pressed', String(active))
}

export class Viewer {
  readonly annotations: Annotations
  private panel?: string
  private world: World
  private origin: Mode = 'cut'
  private labels = { cut: false, plan: true, walk: false }
  private areas = { cut: false, plan: true, walk: false }
  private profile: Profile
  private previousMode?: Mode
  private measureReturn?: Mode
  private tap?: Point & { id: number }
  private heightFrame = 0
  private hints = true
  openEditor = () => {}
  closeEditor = () => {}
  drawEditor = () => {}
  tapEditor?: (point: Point) => void

  constructor(world: World, profile: Profile) {
    this.world = world
    this.profile = profile
    this.annotations = new Annotations(world, (r) => this.select(r))
    world.message = notice
    world.onRender = () => {
      this.annotations.draw()
      this.showDoorAction()
      if (world.editing) this.drawEditor()
      el('loading').hidden = true
    }
    for (const id of modes) el(id).onclick = () => this.mode(id)
    el('entry').onclick = () => this.mode('walk')
    el('leave').onclick = () => this.mode(this.origin)
    const doorAction = el('door-action')
    doorAction.onclick = () => this.useDoor()
    // A click may be suppressed after a touch pan. Consume the tap once on release.
    doorAction.ontouchend = (event) => {
      if (!event.cancelable) return
      event.preventDefault()
      const { clientX, clientY } = event.changedTouches[0]
      if (doorAction.contains(document.elementFromPoint(clientX, clientY))) this.useDoor()
    }
    el('night').onclick = () => this.light(true)
    el('day').onclick = () => this.light(false)
    el('plus').onclick = () => world.cameras.zoomBy(1.25)
    el('minus').onclick = () => world.cameras.zoomBy(0.8)
    el('reset').onclick = () => this.overview()
    el('compass').onclick = () => this.overview(0)
    el('edit').onclick = () => this.edit()
    el('settings').onclick = () => this.settings()
    el('show-ui').onclick = () => this.presentation(false)
    el('brand').onclick = () => this.about()
    el('help').onclick = () => this.help()
    el('layers').onclick = () => this.layers()
    el('views').onclick = () => this.views('views')
    el('rooms').onclick = () => this.views('rooms')
    el('map').onclick = () => this.views('map')
    el('measure').onclick = () => this.measure(!this.annotations.measuring)
    el('full').hidden = !document.fullscreenEnabled
    el('full').onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen()
        else await document.documentElement.requestFullscreen()
      } catch {
        notice('Браузер не разрешил полноэкранный режим')
      }
    }
    document.addEventListener('fullscreenchange', () => {
      const active = !!document.fullscreenElement
      const full = el('full')
      full.title = active ? 'Выйти из полноэкранного режима' : 'На весь экран'
      full.setAttribute('aria-label', full.title)
      full.innerHTML = icon(active ? 'Fullscreen' : 'Maximize')
    })
    const height = el<HTMLInputElement>('height')
    const showHeight = () => {
      el('height-value').textContent = metres(+height.value)
      height.style.setProperty(
        '--amount',
        ((+height.value - +height.min) / (+height.max - +height.min)) * 100 + '%',
      )
    }
    showHeight()
    height.oninput = () => {
      showHeight()
      cancelAnimationFrame(this.heightFrame)
      this.heightFrame = requestAnimationFrame(() => world.setCutHeight(+height.value))
    }
    this.bindPointer()
    document.addEventListener('keydown', (e) => this.key(e))
    this.sync()
    window.addEventListener('resize', () => {
      if (this.profile === 'auto') this.world.setQuality(autoQuality())
    })
  }

  private key(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      if (document.body.classList.contains('presenting')) this.presentation(false)
      else if (this.panel) {
        this.close()
        e.stopImmediatePropagation()
      } else if (this.world.editing) return
      else if (this.annotations.measuring) this.measure(false)
      else if (this.annotations.selected) this.overview()
      else if (this.world.mode === 'walk') this.mode(this.origin)
      return
    }
    if (
      this.world.editing ||
      e.altKey ||
      e.metaKey ||
      e.ctrlKey ||
      (e.target instanceof Element && e.target.closest('input,select,textarea'))
    )
      return
    if (e.code === 'KeyE' && !e.repeat && this.world.mode === 'walk' && !this.panel) this.useDoor()
    if (e.code === 'KeyH' && !e.repeat && !this.annotations.measuring)
      this.presentation(!document.body.classList.contains('presenting'))
    if (e.key === '?' && !e.repeat) {
      if (document.body.classList.contains('presenting')) this.presentation(false)
      this.help()
    }
  }

  private presentation(active: boolean) {
    this.close()
    document.body.classList.toggle('presenting', active)
    if (active && document.activeElement instanceof HTMLElement) document.activeElement.blur()
  }

  private showDoorAction() {
    const door = this.world.doorAction
    const action = el('door-action')
    action.hidden = !door
    if (!door) return
    const name = door.open ? 'Закрыть дверь' : 'Открыть дверь'
    const label = action.querySelector('span')!
    if (label.textContent !== name) label.textContent = name
  }

  private useDoor() {
    const door = this.world.doorAction
    if (door) this.world.toggleDoor(door.id)
    else this.world.clickDoor(innerWidth / 2, innerHeight / 2)
  }

  private bindPointer() {
    const canvas = this.world.canvas
    canvas.addEventListener('pointerdown', (e) => {
      this.close()
      this.tap =
        e.button === 0 && e.isPrimary ? { id: e.pointerId, x: e.clientX, z: e.clientY } : undefined
    })
    canvas.addEventListener('pointermove', (e) => {
      if (this.tap && Math.hypot(e.clientX - this.tap.x, e.clientY - this.tap.z) > tapTolerance)
        this.tap = undefined
      if (this.annotations.measuring && this.annotations.points.length === 1) {
        const point = this.world.point(e.clientX, e.clientY)
        this.annotations.cursor = point && clampPoint(point)
        this.annotations.draw()
      }
    })
    canvas.addEventListener('pointercancel', () => {
      this.tap = undefined
    })
    canvas.addEventListener('pointerup', (e) => {
      if (!this.tap || this.tap.id !== e.pointerId) return
      this.tap = undefined
      if (this.world.editing) {
        const point = this.world.point(e.clientX, e.clientY)
        if (point) this.tapEditor?.(point)
        return
      }
      if (this.world.mode === 'walk') {
        this.world.clickDoor(e.clientX, e.clientY)
        return
      }
      if (document.body.classList.contains('presenting')) {
        this.presentation(false)
        return
      }
      if (this.annotations.measuring) {
        const p = this.world.point(e.clientX, e.clientY)
        if (!p) return
        const a = this.annotations
        if (a.points.length === 2) a.points = []
        a.points.push(clampPoint(p))
        a.cursor = undefined
        a.draw()
        this.hint(
          a.points.length === 1
            ? 'Укажите вторую точку'
            : 'Выберите новую пару точек или завершите замер',
        )
        return
      }
      const room = this.world.pickRoom(e.clientX, e.clientY)
      if (room) this.select(room)
      else if (this.annotations.selected) this.overview()
    })
  }

  private hint(text = '') {
    el('hint').textContent = text
    el('hint').hidden = !text
  }

  private sync() {
    const { mode, night } = this.world
    document.body.dataset.mode = mode
    document.body.classList.toggle('night', night)
    for (const id of modes) pressed(id, mode === id)
    pressed('day', !night)
    pressed('night', night)
    pressed('measure', this.annotations.measuring)
    this.annotations.names = this.labels[mode]
    this.annotations.areas = this.areas[mode]
    this.annotations.draw()
  }

  private mode(mode: Mode, room?: Room) {
    if (this.world.editing) this.finishEdit(false)
    this.close()
    if (this.annotations.measuring) this.measure(false, false)
    const previous = this.world.mode
    if (previous !== 'walk' && mode === 'walk') this.origin = previous
    this.annotations.selected = undefined
    el('selection').hidden = true
    if (!this.world.enter(mode, room)) return
    if (mode === 'walk') {
      drawMap(this.world.activeWalls)
      if (this.hints && previous !== 'walk') {
        notice(
          matchMedia('(any-pointer:coarse)').matches
            ? 'Джойстик для шага, свайп для обзора. Коснитесь двери.'
            : 'WASD или стрелки для шага. Тяните мышью для обзора, нажмите на дверь.',
        )
        this.hints = false
      }
    }
    this.sync()
  }

  private measure(on: boolean, restore = true) {
    this.close()
    if (on) {
      this.measureReturn = this.world.mode
      if (this.world.mode !== 'plan') this.mode('plan')
      else if (this.annotations.selected) this.overview()
    }
    this.annotations.measuring = on
    document.body.classList.toggle('measuring', on)
    this.annotations.points = []
    this.annotations.cursor = undefined
    this.hint(on ? 'Укажите первую точку на плане' : '')
    el('measure').innerHTML =
      icon(on ? 'X' : 'Ruler') + `<span>${on ? 'Завершить' : 'Измерить'}</span>`
    const title = on ? 'Завершить замер' : 'Измерить'
    el('measure').title = title
    el('measure').setAttribute('aria-label', title)
    if (!on && restore && this.measureReturn && this.measureReturn !== 'plan')
      this.mode(this.measureReturn)
    this.sync()
  }

  private edit() {
    this.close()
    if (this.annotations.measuring) this.measure(false)
    this.previousMode = this.world.mode
    this.world.editing = true
    this.annotations.selected = undefined
    el('selection').hidden = true
    document.body.classList.add('editing')
    this.world.enter('plan')
    this.world.resize()
    this.sync()
    this.openEditor()
  }

  finishEdit(restore = true) {
    this.close()
    this.closeEditor()
    document.body.classList.remove('editing')
    this.world.editing = false
    this.world.resize()
    if (restore) this.mode(this.previousMode ?? 'cut')
  }

  private light(night: boolean) {
    this.world.night = night
    this.world.updateLight()
    this.sync()
    if (this.world.mode === 'plan')
      notice(`${dayLabel[Number(night)]}. Освещение видно в разрезе и прогулке.`)
  }

  private select(room: Room) {
    this.close()
    if (this.world.mode === 'walk') {
      this.mode('walk', room)
      return
    }
    if (this.annotations.measuring) this.measure(false, false)
    this.annotations.selected = room
    this.world.cameras.view(room)
    const bar = el('selection')
    bar.hidden = false
    bar.innerHTML = `${button('back', 'ArrowLeft', 'Все помещения')}
      <div class="roomName"><strong>${room.name}</strong><small>${area(room)}</small></div>
      ${button('enter-room', 'Footprints', 'Войти', true)}`
    el('enter-room').className = 'primary'
    el('enter-room').onclick = () => this.mode('walk', room)
    el('back').onclick = () => this.overview()
    this.annotations.draw()
  }

  private overview(angle?: number, incline?: number) {
    this.close()
    this.annotations.selected = undefined
    el('selection').hidden = true
    this.world.cameras.view(undefined, angle, incline)
  }

  private close() {
    if (this.panel) el(this.panel).setAttribute('aria-expanded', 'false')
    this.panel = undefined
    el('panel').hidden = true
  }

  private open(id: string, title: string, top = false) {
    const current = this.panel
    this.close()
    if (current === id) return
    this.panel = id
    el(id).setAttribute('aria-expanded', 'true')
    const panel = el('panel')
    panel.hidden = false
    panel.scrollTop = 0
    panel.className = 'glass' + (top ? ' top' : '') + (id === 'brand' ? ' start' : '')
    panel.innerHTML = `<h2>${title}${button('close', 'X', 'Закрыть')}</h2>`
    el('close').onclick = () => this.close()
    return panel
  }

  private layers() {
    const panel = this.open('layers', 'Слои')
    if (!panel) return
    const { world, annotations } = this
    type Layer = [string, boolean, (v: boolean) => void]
    const layers: Layer[] = [
      [
        'Мебель',
        world.furniture,
        (v) => {
          world.furniture = v
          world.refreshItems()
        },
      ],
      [
        'Декор',
        world.decor,
        (v) => {
          world.decor = v
          world.refreshItems()
        },
      ],
      [
        'Названия комнат',
        annotations.names,
        (v) => {
          this.labels[world.mode] = v
          this.sync()
        },
      ],
      [
        'Площади',
        annotations.areas,
        (v) => {
          this.areas[world.mode] = v
          this.sync()
        },
      ],
    ]
    if (world.mode === 'plan')
      layers.push([
        'Размеры, мм',
        world.dimensions,
        (v) => {
          world.dimensions = v
          world.resize()
        },
      ])
    for (const [name, value, change] of layers) {
      const label = document.createElement('label')
      label.className = 'toggle'
      label.innerHTML = `<span>${name}</span><input type="checkbox"/>`
      const input = label.querySelector('input')!
      input.checked = value
      input.onchange = () => change(input.checked)
      panel.append(label)
    }
  }

  private row(name: string, symbol: SymbolName, click: () => void, detail = '') {
    const row = document.createElement('button')
    row.className = 'row'
    row.innerHTML = `${icon(symbol, 18)}<span>${name}</span><small>${detail}</small>`
    row.onclick = click
    el('panel').append(row)
    return row
  }

  private views(id: string) {
    const panel = this.open(id, id === 'views' ? 'Ракурсы' : 'Перейти в комнату')
    if (!panel) return
    if (this.world.mode === 'cut') {
      this.row('Общий вид', 'Cuboid', () => this.overview())
      this.row('Со стороны окон', 'Camera', () => this.overview(-0.55, 0.68))
      this.row('Со стороны лоджии', 'Camera', () => this.overview(2.2, 0.78))
      this.row('Сверху', 'Grid2X2', () => this.overview(0, 0.001))
      panel.append(document.createElement('hr'))
    }
    const order = [
      'entry',
      'living',
      'bedroom',
      'boy',
      'girl',
      'balcony',
      'bath',
      'shower',
      'laundry',
      'hall',
    ]
    for (const id of order) {
      const room = rooms.find((r) => r.id === id)!
      this.row(room.name, 'MapPin', () => this.select(room), area(room))
    }
  }

  private settings() {
    const panel = this.open('settings', 'Настройки', true)
    if (!panel) return
    panel.insertAdjacentHTML('beforeend', '<div class="section">Качество графики</div>')
    for (const profile of Object.keys(qualityLabels) as Profile[]) {
      const row = this.row(
        qualityLabels[profile],
        profile === this.profile ? 'Check' : 'Grid2X2',
        () => {
          this.profile = profile
          this.world.setQuality(resolve(profile))
          try {
            localStorage.setItem('goose-quality', profile)
          } catch {
            notice('Настройка действует до перезагрузки')
          }
          this.close()
        },
        profile === 'auto' ? qualityLabels[autoQuality()] : '',
      )
      row.setAttribute('aria-pressed', String(profile === this.profile))
    }
    panel.append(document.createElement('hr'))
    if (!this.world.editing && !this.annotations.measuring)
      this.row('Скрыть панели', 'EyeOff', () => this.presentation(true), 'H')
    this.row('Как управлять', 'CircleHelp', () => this.help())
    this.row('О квартире', 'Info', () => this.about())
  }

  private help() {
    const panel = this.open('help', 'Управление', true)
    panel?.insertAdjacentHTML(
      'beforeend',
      `<p><b>В разрезе.</b> Вращайте квартиру мышью или пальцем. Перемещайте правой кнопкой или двумя пальцами. Колесо и щипок меняют масштаб.</p>
    <p><b>План.</b> Тяните для перемещения. Нажмите на помещение, чтобы приблизить его или войти. Для замера выберите две точки на плане.</p>
    <p><b>Прогулка.</b> Двигайтесь клавишами WASD, стрелками или джойстиком. Тяните для обзора. Коснитесь двери или посмотрите на проём вблизи и нажмите кнопку на экране или клавишу E.</p>
    <p><b>Редактор.</b> Перетаскивайте предметы и меняйте отделку. Варианты сохраняются в этом браузере.</p>
    <p>H скрывает и возвращает панели. Esc закрывает панель или возвращает к обзору.</p>`,
    )
  }

  private about() {
    const panel = this.open('brand', 'Goose Home', true)
    if (!panel) return
    panel.insertAdjacentHTML(
      'beforeend',
      `<p><b>80,97 м² · 2 этаж</b></p><p>Кухня-гостиная, спальня, две детские, два санузла и прачечная. С остеклённой лоджией площадь составляет 84,34 м².</p>
      <p>Площади указаны по плану застройщика. Высота потолков ${metres(heights.ceiling)}, дверей ${metres(heights.door)} и подоконников ${metres(heights.sill)} принята для визуализации. Вид во двор условный.</p>
      <p>Варианты интерьера хранятся на этом устройстве. Названия и площади комнат относятся к исходному плану.</p><hr/>`,
    )
    this.row('Управление', 'CircleHelp', () => this.help())
  }
}
