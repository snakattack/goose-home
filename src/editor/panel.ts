import { heights } from '../apartment/types'
import { defaultFloor } from '../apartment/build'
import { roomAt, rooms } from '../apartment/plan'
import { strip } from '../apartment/parts'
import type { Point, RoomId, Wall } from '../apartment/types'
import { catalog } from '../furniture/catalog'
import type { FurnitureItem, FurnitureKind } from '../furniture/types'
import { floorFinishes } from '../scene/materials'
import type { World } from '../scene/world'
import { clampPoint, metres } from '../ui/annotations'
import { button, el, icon } from '../ui/shell'
import { notice, tapTolerance, type Viewer } from '../ui/viewer'
import {
  canBuild,
  canPlace,
  designWalls,
  findPlacement,
  original,
  partition,
  spec,
  uniqueId,
  type Design,
  type Floor,
} from './design'
import type { History } from './history'

type Tab = 'objects' | 'finish' | 'walls' | 'variants'
interface Drag {
  pointer: number
  touch?: { x: number; y: number }
  origin: FurnitureItem
  offset: Point
  candidate: FurnitureItem
}

const colors = [
  '#fff9ee',
  '#d3bc9f',
  '#a67d61',
  '#bf836f',
  '#809980',
  '#85a2b8',
  '#455d60',
  '#3f4143',
]
const wallsPalette = [
  '#fff9ee',
  '#f3e8df',
  '#d4d2c9',
  '#dec3b8',
  '#c6d1c0',
  '#bbced9',
  '#869998',
  '#676663',
]

function swatches(palette: string[], value?: string) {
  return (
    '<div class="colors">' +
    palette
      .map(
        (hex) =>
          `<button class="swatch" style="--swatch:${hex}" data-color="${hex}" aria-label="Цвет ${hex}" aria-pressed="${hex === value}"></button>`,
      )
      .join('') +
    '</div>'
  )
}

export class Editor {
  private tab: Tab = 'objects'
  private room: RoomId = 'living'
  private selected?: string
  private removing?: number
  private replacing = false
  private wall?: Wall
  private anchor?: Point
  private preview?: Wall
  private drag?: Drag
  private lastMarks?: string
  private panel = el('editor')
  private world: World
  private history: History
  private viewer: Viewer

  constructor(world: World, history: History, viewer: Viewer) {
    this.world = world
    this.history = history
    this.viewer = viewer
    viewer.openEditor = () => {
      this.panel.hidden = false
      this.show('objects')
    }
    viewer.closeEditor = () => {
      this.panel.hidden = true
      this.clear()
      this.lastMarks = undefined
      el('marks').innerHTML = ''
      this.world.canvas.style.cursor = ''
    }
    viewer.drawEditor = () => this.draw()
    // A wall or a finish needs a completed tap, not the first finger of a pinch.
    viewer.tapEditor = (p) => {
      if (this.tab === 'walls') this.pickWall(clampPoint(p))
      if (this.tab === 'finish') {
        const room = roomAt(p.x, p.z)
        if (room) {
          this.room = room.id
          this.render()
        }
      }
    }
    this.bind()
  }

  private get design() {
    return this.history.current
  }
  private get item() {
    return this.design.items.find((i) => i.id === this.selected)
  }

  private endDrag(cancel: boolean) {
    if (!this.drag) return
    if (cancel) this.world.preview(this.drag.origin)
    this.drag = undefined
    this.world.cameras.controls.enablePan = true
  }

  private clear() {
    this.endDrag(true)
    this.selected = undefined
    this.anchor = this.preview = this.wall = this.removing = undefined
    this.replacing = false
  }

  private show(tab: Tab) {
    this.clear()
    this.tab = tab
    this.world.showFinishes(tab === 'finish')
    this.render()
  }

  private commit(changes: Partial<Design>) {
    this.history.commit({ ...this.design, ...changes })
    this.world.rebuild(this.design)
    this.render()
  }

  private undo(redo = false) {
    // Cancel an in-progress drag before the history snapshot updates the meshes.
    this.clear()
    this.history.undo(redo)
    this.world.rebuild(this.design)
    this.render()
  }

  private update(next: FurnitureItem) {
    if (!canPlace(this.design, next)) {
      this.world.rebuild(this.design)
      notice('Не хватает места. Проверьте стены, двери и соседние предметы.')
      this.draw()
      return
    }
    this.commit({ items: this.design.items.map((item) => (item.id === next.id ? next : item)) })
  }

  private add(kind: FurnitureKind) {
    const old = this.replacing ? this.item : undefined
    const near = old ?? rooms.find((r) => r.id === this.room)!.label
    const item: FurnitureItem = {
      id: old?.id ?? uniqueId(),
      kind,
      x: near.x,
      z: near.z,
      rotation: old?.rotation ?? 0,
    }
    const result = findPlacement(this.design, item, near)
    if (!result) {
      notice(
        'В этой комнате нет места без риска перекрыть проход. Освободите место или выберите другую комнату.',
      )
      return
    }
    this.replacing = false
    this.selected = result.id
    this.commit({
      items: old
        ? this.design.items.map((i) => (i.id === old.id ? result : i))
        : [...this.design.items, result],
    })
    const target = roomAt(result.x, result.z)
    if (target) notice(`${target.name} · ${spec(result).name}`)
  }

  private key(e: KeyboardEvent) {
    if (!this.world.editing) return
    if (e.key === 'Escape') {
      if (this.item || this.wall || this.anchor || this.replacing) this.show(this.tab)
      else this.viewer.finishEdit()
      return
    }
    if (e.target instanceof Element && e.target.closest('input,select,textarea')) return
    if ((e.ctrlKey || e.metaKey) && (e.code === 'KeyZ' || e.code === 'KeyY')) {
      e.preventDefault()
      this.undo(e.shiftKey || e.code === 'KeyY')
      return
    }
    const item = this.item
    if (!item || this.drag) return
    if (e.key === 'Delete' || e.key === 'Backspace') el('delete-item')?.click()
    if (e.key.startsWith('Arrow')) {
      e.preventDefault()
      const step = e.shiftKey ? 100 : 10
      const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft')
      const dz = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp')
      this.update({ ...item, x: item.x + dx * step, z: item.z + dz * step })
    }
  }

  private bind() {
    document.addEventListener('keydown', (e) => this.key(e))
    const canvas = this.world.canvas
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (!this.world.editing || this.tab !== 'objects') return
        if (!e.isPrimary) {
          if (this.drag) {
            this.endDrag(true)
            this.draw()
          }
          return
        }
        if (e.button !== 0) return
        const p = this.world.point(e.clientX, e.clientY)
        if (!p) return
        const id = this.world.pickItem(e.clientX, e.clientY)
        const item = this.design.items.find((i) => i.id === id)
        this.clear()
        this.selected = id
        if (item) {
          this.drag = {
            pointer: e.pointerId,
            origin: item,
            candidate: item,
            offset: { x: item.x - p.x, z: item.z - p.z },
          }
          canvas.setPointerCapture(e.pointerId)
          // OrbitControls must track both touches to measure a pinch. Suppress
          // single-finger panning only while the item owns the first touch.
          if (e.pointerType === 'touch') {
            this.drag.touch = { x: e.clientX, y: e.clientY }
            this.world.cameras.controls.enablePan = false
          } else e.stopImmediatePropagation()
        } else {
          const room = roomAt(p.x, p.z)
          if (room) this.room = room.id
        }
        this.render()
      },
      true,
    )
    canvas.addEventListener('pointermove', (e) => {
      if (!this.world.editing) return
      const p = this.world.point(e.clientX, e.clientY)
      if (!p) return
      const drag = this.drag
      if (drag && drag.pointer === e.pointerId) {
        if (drag.touch) {
          const { x, y } = drag.touch
          if (Math.hypot(e.clientX - x, e.clientY - y) <= tapTolerance) return
          drag.touch = undefined
        }
        drag.candidate = {
          ...drag.origin,
          ...clampPoint({ x: p.x + drag.offset.x, z: p.z + drag.offset.z }),
        }
        this.world.preview(drag.candidate)
        this.draw()
      } else if (this.anchor && e.pointerType !== 'touch' && !e.buttons) {
        this.preview = partition(this.anchor, clampPoint(p))
        this.draw()
      }
    })
    canvas.addEventListener('pointerup', (e) => {
      const drag = this.drag
      if (!drag || drag.pointer !== e.pointerId) return
      this.endDrag(false)
      const { origin, candidate } = drag
      if (origin.x !== candidate.x || origin.z !== candidate.z) this.update(candidate)
      else this.draw()
    })
    canvas.addEventListener('lostpointercapture', (e) => {
      if (this.drag?.pointer === e.pointerId) {
        this.endDrag(true)
        this.draw()
      }
    })
  }

  private pickWall(point: Point) {
    if (this.anchor) {
      const w = partition(this.anchor, point)
      if (!canBuild(this.design, w)) {
        notice('Минимум 25 см. Нужен свободный участок без пересечений.')
        return
      }
      this.anchor = undefined
      this.preview = undefined
      this.wall = w
      this.commit({ partitions: [...this.design.partitions, w] })
      return
    }
    const threshold = 7000 / this.world.cameras.zoom
    this.wall = designWalls(this.design).find((w) => {
      const [x, z, r, b] = strip(w)
      return (
        w.editable &&
        point.x >= x - threshold &&
        point.x <= r + threshold &&
        point.z >= z - threshold &&
        point.z <= b + threshold
      )
    })
    if (!this.wall) this.anchor = point
    this.render()
  }

  private draw() {
    let marks = ''
    const { cameras } = this.world
    const item = this.drag?.candidate ?? this.item
    const rect = (l: number, t: number, r: number, b: number, angle = 0, warning = false) => {
      const start = cameras.project({ x: l, z: t }),
        end = cameras.project({ x: r, z: b })
      return `<rect class="editor-target ${warning ? 'conflict' : ''}" x="${start.x}" y="${start.y}" width="${end.x - start.x}" height="${end.y - start.y}" transform="rotate(${angle},${(end.x + start.x) / 2},${(end.y + start.y) / 2})"/>`
    }
    if (item && this.tab === 'objects') {
      const x = item.x,
        z = item.z,
        w = (item.width ?? spec(item).width) / 2,
        d = (item.depth ?? spec(item).depth) / 2
      marks = rect(x - w, z - d, x + w, z + d, item.rotation, !canPlace(this.design, item))
    } else if (this.tab === 'finish') {
      marks = rooms
        .find((r) => r.id === this.room)!
        .rects.map((r) => rect(...r))
        .join('')
    } else if (this.wall || this.preview) {
      const wall = this.wall ?? this.preview!
      marks = rect(...strip(wall), 0, !!this.preview && !canBuild(this.design, wall))
    } else if (this.anchor) {
      const p = cameras.project(this.anchor)
      marks = `<circle class="endpoint" cx="${p.x}" cy="${p.y}" r="5"/>`
    }
    // Loading textures redraws the canvas without moving the selection.
    if (marks === this.lastMarks) return
    el('marks').innerHTML = marks
    this.lastMarks = marks
  }

  private render() {
    this.world.canvas.style.cursor =
      this.tab === 'walls' ? 'crosshair' : this.tab === 'objects' ? 'move' : ''
    this.panel.innerHTML = `<div class="editor-head">
      <h2>Редактор<div>${button('undo', 'Undo2', 'Отменить')}${button('redo', 'Redo2', 'Повторить')}${button('done', 'Check', 'Готово', true)}</div></h2>
      <nav aria-label="Редактирование">
        ${button('objects', 'Armchair', 'Мебель', true)}
        ${button('finish', 'PaintRoller', 'Отделка', true)}
        ${button('walls', 'BrickWall', 'Стены', true)}
        ${button('variants', 'Save', 'Варианты', true)}
      </nav></div>
      <div id="edit-body"></div>`
    for (const id of ['objects', 'finish', 'walls', 'variants'] as const) {
      el(id).onclick = () => this.show(id)
      el(id).setAttribute('aria-pressed', String(id === this.tab))
    }
    el('done').onclick = () => this.viewer.finishEdit()
    el<HTMLButtonElement>('undo').disabled = !this.history.canUndo
    el<HTMLButtonElement>('redo').disabled = !this.history.canRedo
    el('undo').onclick = () => this.undo()
    el('redo').onclick = () => this.undo(true)
    const body = el('edit-body')
    if (this.tab === 'objects') this.objects(body)
    if (this.tab === 'walls') this.partitions(body)
    if (this.tab === 'finish') this.finish(body)
    if (this.tab === 'variants') this.variants(body)
    this.draw()
  }

  private roomPicker(body: HTMLElement) {
    body.insertAdjacentHTML(
      'beforeend',
      `<label class="section" for="edit-room">Помещение</label>
      <select id="edit-room">${rooms.map((r) => `<option value="${r.id}">${r.name}</option>`).join('')}</select>`,
    )
    const picker = el<HTMLSelectElement>('edit-room')
    picker.value = this.room
    picker.onchange = () => {
      this.room = picker.value as RoomId
      this.render()
    }
  }

  private objects(body: HTMLElement) {
    const item = this.item
    if (!item || this.replacing) {
      if (!this.replacing) this.roomPicker(body)
      else {
        body.innerHTML = button('cancel-replace', 'ChevronLeft', 'Отменить замену', true)
        el('cancel-replace').onclick = () => {
          this.replacing = false
          this.render()
        }
      }
      body.insertAdjacentHTML(
        'beforeend',
        `<p>${this.replacing ? 'Выберите новый предмет.' : 'Перетащите предмет на плане или добавьте новый из каталога.'}</p>`,
      )
      body.insertAdjacentHTML(
        'beforeend',
        '<div class="section">Каталог · ширина × глубина, см</div>',
      )
      for (const kind of Object.keys(catalog) as FurnitureKind[]) {
        if (catalog[kind].height >= heights.ceiling) continue
        const entry = catalog[kind]
        const row = document.createElement('button')
        row.className = 'row'
        row.dataset.kind = kind
        row.innerHTML = `${icon('Plus', 17)}<span>${entry.name}</span><small>${entry.width / 10} × ${entry.depth / 10}</small>`
        row.onclick = () => this.add(kind)
        body.append(row)
      }
      return
    }
    const details = spec(item)
    body.innerHTML = `<h3>${details.name}</h3>
      <p>${metres(item.width ?? details.width)} × ${metres(item.depth ?? details.depth)} · ${item.rotation}°</p>
      <div class="controls">${button('left', 'RotateCcw', '−90°', true)}
      ${button('right', 'RotateCw', '+90°', true)}
      ${button('fine', 'RotateCw', '+15°', true)}</div>
      <div class="section">Цвет</div>${swatches(colors, item.color)}
      <hr/><div class="controls">${button('replace', 'Sofa', 'Заменить', true)}${button('delete-item', 'Trash2', 'Удалить', true)}</div>
      <hr/>${button('add', 'Plus', 'К каталогу', true)}`
    for (const [id, delta] of [
      ['left', -90],
      ['right', 90],
      ['fine', 15],
    ] as const)
      el(id).onclick = () => this.update({ ...item, rotation: (item.rotation + delta + 360) % 360 })
    body
      .querySelectorAll<HTMLElement>('[data-color]')
      .forEach((s) => (s.onclick = () => this.update({ ...item, color: s.dataset.color })))
    el('replace').onclick = () => {
      this.replacing = true
      this.render()
    }
    el('delete-item').onclick = () => {
      this.clear()
      this.commit({ items: this.design.items.filter((i) => i.id !== item.id) })
    }
    el('add').onclick = () => this.show('objects')
  }

  private finish(body: HTMLElement) {
    this.roomPicker(body)
    const floor = this.design.floors[this.room] ?? defaultFloor(this.room)
    body.insertAdjacentHTML(
      'beforeend',
      `<p class="section">Пол в комнате</p>
      <div class="finishes">${Object.entries(floorFinishes)
        .map(
          ([key, name]) =>
            `<button data-floor="${key}" aria-pressed="${floor === key}"><span>${name}</span></button>`,
        )
        .join('')}</div>
      <p class="section">Цвет стен во всей квартире</p>
      ${swatches(wallsPalette, this.design.wallColor)}
      <p>Выберите комнату на плане или в списке. Для просмотра при разном освещении перейдите в разрез или прогулку.</p>`,
    )
    body.querySelectorAll<HTMLElement>('[data-floor]').forEach(
      (s) =>
        (s.onclick = () =>
          this.commit({
            floors: { ...this.design.floors, [this.room]: s.dataset.floor as Floor },
          })),
    )
    body
      .querySelectorAll<HTMLElement>('[data-color]')
      .forEach((s) => (s.onclick = () => this.commit({ wallColor: s.dataset.color! })))
  }

  private partitions(body: HTMLElement) {
    const wall = this.wall
    if (wall) {
      body.innerHTML = `<h3>Перегородка · ${metres(wall.end - wall.start)}</h3>
        <p>Толщина ${wall.thickness / 10} см${wall.openings?.length ? ' · вместе с проёмом' : ''}</p>
        ${button('remove-wall', 'Trash2', 'Удалить перегородку', true)}`
      el('remove-wall').onclick = () => {
        this.clear()
        this.commit(
          wall.id.startsWith('partition-')
            ? { partitions: this.design.partitions.filter((w) => w.id !== wall.id) }
            : { removed: [...this.design.removed, wall.id] },
        )
      }
    } else {
      body.innerHTML = this.anchor
        ? `<p>Укажите конец перегородки на плане. Она будет параллельна ближайшей оси.</p>${button('cancel-draw', 'X', 'Отменить', true)}`
        : '<p>Выберите перегородку для удаления. Чтобы провести новую, нажмите на две свободные точки плана. Толщина новой стены 10 см.</p><p>Наружные и капитальные стены защищены. Площади остаются по исходному плану.</p>'
      if (this.anchor) el('cancel-draw').onclick = () => this.show('walls')
    }
  }

  private variants(body: HTMLElement) {
    body.innerHTML = `<form id="save-design"><input aria-label="Название варианта" maxlength="52" placeholder="Вариант ${this.history.variants.length + 1}"/>${button('save', 'Save', 'Сохранить', true)}</form>
    <p>Изменения сохраняются на этом устройстве автоматически. Создайте отдельную копию, чтобы вернуться к ней позже.</p>`
    const form = el<HTMLFormElement>('save-design')
    el('save').className = 'primary'
    el<HTMLButtonElement>('save').type = 'submit'
    form.onsubmit = (e) => {
      e.preventDefault()
      const input = form.querySelector('input')!
      this.removing = undefined
      if (this.history.save(input.value.trim() || input.placeholder)) notice('Вариант сохранён')
      this.render()
    }
    this.history.variants.forEach((variant, i) => {
      const row = document.createElement('div')
      row.className = 'controls variant'
      const confirm = this.removing === i
      row.innerHTML =
        button('use-' + i, 'Copy', 'Открыть вариант', true) +
        button('forget-' + i, 'Trash2', confirm ? 'Подтвердить' : 'Удалить вариант', confirm)
      const load = row.querySelector('button')!
      load.querySelector('span')!.textContent = variant.name
      load.onclick = () => {
        this.removing = undefined
        this.commit(variant.design)
        notice('Вариант открыт')
      }
      row.querySelectorAll('button')[1].onclick = () => {
        if (confirm) {
          this.history.forget(i)
          this.removing = undefined
        } else this.removing = i
        this.render()
      }
      body.append(row)
    })
    body.insertAdjacentHTML(
      'beforeend',
      '<hr/>' + button('restore', 'RotateCcw', 'Вернуть исходную квартиру', true),
    )
    el('restore').onclick = () => {
      this.clear()
      this.commit(original)
      notice('Исходная квартира восстановлена')
    }
  }
}
