import { isDesign, original, type Design } from './design'

const key = 'goose-home:designs:v1'
const limit = 60
interface Variant {
  name: string
  design: Design
}

function validVariant(value: unknown): value is Variant {
  return (
    typeof value === 'object' &&
    value !== null &&
    'name' in value &&
    typeof value.name === 'string' &&
    value.name.trim().length > 0 &&
    'design' in value &&
    isDesign(value.design)
  )
}

/** Snapshots share immutable items. Only the working design and named copies persist. */
export class History {
  current = original
  variants: Variant[] = []
  private past: Design[] = []
  private future: Design[] = []
  constructor(private readonly warn: (message: string) => void) {
    try {
      const raw = localStorage.getItem(key)
      if (!raw) return
      const { current, variants } = JSON.parse(raw) as { current: unknown; variants: unknown }
      if (Array.isArray(variants)) this.variants = variants.filter(validVariant)
      if (!isDesign(current)) {
        warn('Не удалось восстановить текущий вариант. Показана исходная квартира.')
        return
      }
      this.current = current
      if (!Array.isArray(variants) || this.variants.length !== variants.length)
        warn('Некоторые сохранённые варианты пропущены из-за ошибок в данных.')
    } catch {
      warn('Не удалось открыть локальные данные. Показана исходная квартира.')
    }
  }

  get canUndo() {
    return this.past.length > 0
  }
  get canRedo() {
    return this.future.length > 0
  }

  private persist() {
    try {
      localStorage.setItem(key, JSON.stringify({ current: this.current, variants: this.variants }))
      return true
    } catch {
      this.warn('Не удалось записать изменения. Они доступны до перезагрузки страницы.')
      return false
    }
  }

  commit(next: Design) {
    if (next === this.current) return
    this.past.push(this.current)
    if (this.past.length > limit) this.past.shift()
    this.current = next
    this.future = []
    this.persist()
  }

  undo(redo = false) {
    const next = (redo ? this.future : this.past).pop()
    if (!next) return
    const destination = redo ? this.past : this.future
    destination.push(this.current)
    this.current = next
    this.persist()
  }

  save(name: string) {
    if (!name.trim()) {
      this.warn('Укажите название варианта.')
      return false
    }
    this.variants.unshift({ name: name.trim(), design: this.current })
    return this.persist()
  }

  forget(index: number) {
    if (!Number.isInteger(index) || index < 0 || index >= this.variants.length) return
    this.variants.splice(index, 1)
    this.persist()
  }
}
