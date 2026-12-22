import { heights } from '../apartment/types'
import { assetURL } from '../assets'
import {
  Armchair,
  ArrowLeft,
  BrickWall,
  Camera,
  Check,
  ChevronLeft,
  CircleHelp,
  Copy,
  Cuboid,
  DoorOpen,
  Eye,
  EyeOff,
  Footprints,
  Focus,
  Fullscreen,
  Grid2X2,
  Info,
  Layers,
  LayoutDashboard,
  MapPin,
  Maximize,
  Minus,
  Moon,
  PaintRoller,
  PencilRuler,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Ruler,
  Save,
  Settings2,
  Sofa,
  Sun,
  Trash2,
  Undo2,
  X,
  type IconNode,
} from 'lucide'

const icons = {
  Armchair,
  ArrowLeft,
  BrickWall,
  Camera,
  Check,
  ChevronLeft,
  CircleHelp,
  Copy,
  Cuboid,
  DoorOpen,
  Eye,
  EyeOff,
  Footprints,
  Focus,
  Fullscreen,
  Grid2X2,
  Info,
  Layers,
  LayoutDashboard,
  MapPin,
  Maximize,
  Minus,
  Moon,
  PaintRoller,
  PencilRuler,
  Plus,
  Redo2,
  RotateCcw,
  RotateCw,
  Ruler,
  Save,
  Settings2,
  Sofa,
  Sun,
  Trash2,
  Undo2,
  X,
}
export type SymbolName = keyof typeof icons
export function icon(name: SymbolName, size = 20) {
  const nodes: IconNode = icons[name]
  const paths = nodes
    .map(([tag, attrs]) => {
      const attr = Object.entries(attrs)
        .map(([key, value]) => `${key}="${value}"`)
        .join(' ')
      return `<${tag} ${attr}/>`
    })
    .join('')
  return `<svg class="icon" aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`
}
export function button(id: string, symbol: SymbolName, label: string, show = false) {
  return `<button type="button" id="${id}" title="${label}" aria-label="${label}">${icon(symbol)}${show ? `<span>${label}</span>` : ''}</button>`
}
export function el<T extends HTMLElement = HTMLElement>(id: string) {
  return document.getElementById(id) as T
}

export function shell() {
  el('ui').innerHTML = `
    <header>
      <button id="brand" title="О квартире" aria-label="Goose Home. О квартире">
        <img src="${assetURL('goose.svg')}" width="44" height="44" alt="" />
        <span><strong>Goose Home</strong><small>80,97 м² <b>·</b> 2 этаж</small></span>
      </button>
      <nav class="glass" id="modes" aria-label="Режим просмотра">
        ${button('cut', 'Cuboid', 'В разрезе', true)}
        ${button('plan', 'LayoutDashboard', 'План', true)}
        ${button('walk', 'Footprints', 'Прогулка', true)}
      </nav>
      <div id="actions">
        <div id="light" class="glass" role="group" aria-label="Освещение">
          ${button('day', 'Sun', 'День')}${button('night', 'Moon', 'Вечер')}
        </div>
        ${button('settings', 'Settings2', 'Настройки')}${button('full', 'Maximize', 'На весь экран')}
      </div>
    </header>
    <aside id="navigation">
      <div class="glass" id="zoom">
        ${button('plus', 'Plus', 'Приблизить')}${button('minus', 'Minus', 'Отдалить')}
        ${button('reset', 'Focus', 'Исходный вид')}
      </div>
    </aside>
    <footer>
      <div id="height-control" class="glass">
        <label for="height">Высота стен <output for="height" id="height-value"></output></label>
        <input id="height" type="range" value="1150" min="150" max="${heights.ceiling}" step="50"/>
      </div>
      <nav class="glass" id="tools" aria-label="Инструменты">
        ${button('layers', 'Layers', 'Слои', true)}
        ${button('measure', 'Ruler', 'Измерить', true)}
        ${button('views', 'Camera', 'Ракурсы', true)}
        ${button('edit', 'PencilRuler', 'Редактор', true)}
      </nav>
      <div id="orient">
        <button id="compass" aria-label="Вернуть ориентацию плана" title="Вернуть ориентацию плана">
          <svg viewBox="-40 -40 80 80" aria-hidden="true">
            <circle r="32" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="1.4 6.98"/>
            <path d="M0-23 9 0H-9Z" fill="#206954"/>
            <path d="M0 23 9 0H-9Z" fill="#a6b3ad"/>
            <circle r="2.2" fill="white"/>
          </svg>
        </button>
        ${button('help', 'CircleHelp', 'Управление')}
      </div>
    </footer>
    <div class="glass" id="walkbar">
      ${button('entry', 'DoorOpen', 'К входу', true)}
      ${button('rooms', 'MapPin', 'Комнаты', true)}
      ${button('leave', 'ArrowLeft', 'Выйти', true)}
    </div>
    <button id="door-action" class="glass" hidden>
      ${icon('DoorOpen', 18)}<span></span><kbd aria-hidden="true">E</kbd>
    </button>
    <button id="map" class="glass" title="Выбрать комнату">
      <svg id="mini" viewBox="-950 -820 14800 11900" aria-hidden="true"></svg>
      <span></span>
    </button>
    <div id="selection" class="glass" hidden></div>
    <aside id="panel" class="glass" hidden></aside>
    <aside id="editor" class="glass" aria-label="Редактор квартиры" hidden></aside>
    ${button('show-ui', 'Eye', 'Показать панели (H)')}
    <output id="hint" hidden></output>
  `
}
