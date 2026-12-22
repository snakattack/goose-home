import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { original, partition, type Design } from './design'
import { History } from './history'

let saved: string | null
const warn = vi.fn()

beforeEach(() => {
  saved = null
  warn.mockClear()
  vi.stubGlobal('localStorage', {
    getItem: () => saved,
    setItem: (_key: string, value: string) => {
      saved = value
    },
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
})

const customized: Design = {
  items: [],
  wallColor: '#ffeedd',
  removed: ['living-south'],
  floors: { living: 'tile' },
  partitions: [partition({ x: 400, z: 7300 }, { x: 1850, z: 7300 })],
}

it('persists the current design separately from named variants across reloads', () => {
  const history = new History(warn)
  history.commit(customized)
  expect(history.save('  Новый зал  ')).toBe(true)
  history.commit(original)
  const restored = new History(warn)
  expect(restored.current).toEqual(original)
  expect(restored.variants).toEqual([{ name: 'Новый зал', design: customized }])
  expect(restored.canUndo).toBe(false)
  restored.forget(-1)
  expect(restored.variants).toHaveLength(1)
  restored.forget(0)
  expect(new History(warn).variants).toEqual([])
  expect(warn).not.toHaveBeenCalled()
})

it('persists undo and redo and discards the redo branch after a new edit', () => {
  const history = new History(warn)
  history.commit(history.current)
  expect(history.canUndo).toBe(false)
  history.commit(customized)
  history.undo()
  expect(new History(warn).current).toEqual(original)
  expect(history.canRedo).toBe(true)
  history.undo(true)
  expect(new History(warn).current).toEqual(customized)
  history.undo()
  history.commit({ ...original, wallColor: '#cccccc' })
  expect(history.canRedo).toBe(false)
  history.undo(true)
  expect(history.current.wallColor).toBe('#cccccc')
})

it('limits undo to the most recent 60 edits', () => {
  const history = new History(warn)
  for (let i = 0; i < 65; i++)
    history.commit({ ...customized, wallColor: '#' + i.toString(16).padStart(6, '0') })
  for (let i = 0; i < 60; i++) history.undo()
  expect(history.canUndo).toBe(false)
  expect(history.current.wallColor).toBe('#000004')
})

it('recovers valid named copies from malformed data without restoring a broken current design', () => {
  saved = JSON.stringify({
    current: { ...original, removed: ['north'] },
    variants: [
      null,
      { name: 'Повреждён', design: { items: [] } },
      { name: 'Копия', design: customized },
    ],
  })
  const history = new History(warn)
  expect(history.current).toEqual(original)
  expect(history.variants).toEqual([{ name: 'Копия', design: customized }])
  saved = '{"broken"'
  expect(new History(warn).current).toEqual(original)
  expect(warn).toHaveBeenCalledTimes(2)
})

it('keeps edits usable in memory if storage is blocked and reports failed saves', () => {
  vi.stubGlobal('localStorage', {
    getItem() {
      throw new Error('blocked')
    },
    setItem() {
      throw new Error('full')
    },
  })
  const history = new History(warn)
  expect(history.save('   ')).toBe(false)
  history.commit(customized)
  expect(history.save('Копия')).toBe(false)
  expect(history.current).toEqual(customized)
  history.undo()
  expect(history.current).toEqual(original)
  expect(warn).toHaveBeenCalled()
})
