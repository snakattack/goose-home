import { expect, test, type Page } from '@playwright/test'
import type { Design } from '../src/editor/design'

test.use({ contextOptions: { reducedMotion: 'reduce' } })
test.afterEach(async ({ page }) => {
  expect(await page.pageErrors()).toEqual([])
  const messages = await page.consoleMessages()
  expect(messages.filter((m) => m.type() === 'error').map((m) => m.text())).toEqual([])
})

async function current(page: Page): Promise<Design> {
  const raw = await page.evaluate(() => localStorage.getItem('goose-home:designs:v1'))
  if (!raw) throw new Error('Нет сохранённого проекта')
  return (JSON.parse(raw) as { current: Design }).current
}

async function openEditor(page: Page) {
  await expect(page.locator('#loading')).toBeHidden()
  await page.getByRole('button', { name: 'Редактор', exact: true }).click()
  await expect(page.locator('#editor')).toBeVisible()
  await page.locator('#finish').click()
  // Calibrate from the visible kitchen outline, independent of the viewport and zoom.
  await expect(page.locator('#edit-room')).toHaveValue('living')
  const outline = page.locator('#marks .editor-target')
  await expect(outline).toBeVisible()
  const kitchen = await outline.evaluate((rect) => {
    const { x, y, width, height } = rect.getBoundingClientRect()
    return { x, y, width, height }
  })
  return (x: number, z: number): [number, number] => [
    kitchen.x + (x * kitchen.width) / 5980,
    kitchen.y + ((z - 2900) * kitchen.height) / 4170,
  ]
}

test('выбор, перенос и поворот предмета, история и каталог', async ({ page }) => {
  await page.goto('/')
  const xy = await openEditor(page)
  await page.locator('#objects').click()
  await page.mouse.move(...xy(1920, 3975))
  await page.mouse.down()
  await expect(page.locator('#edit-body h3')).toHaveText('Журнальный стол')
  await page.mouse.move(...xy(2240, 3975), { steps: 3 })
  await page.mouse.up()
  const moved = await current(page)
  const table = moved.items.find((i) => i.id === 'living-coffee')!
  expect(Math.abs(table.x - 2240)).toBeLessThan(30)
  await page.mouse.down()
  await page.mouse.move(...xy(2090, 3975))
  await page.keyboard.press('Control+z')
  await page.mouse.up()
  // The point near the original left edge would miss a stale preview at x=2240.
  await page.mouse.click(...xy(1640, 3975))
  await expect(page.locator('#edit-body h3')).toHaveText('Журнальный стол')
  await page.locator('#redo').click()
  await page.mouse.click(...xy(2240, 3975))
  await page.locator('#right').click()
  const rotated = await current(page)
  expect(rotated.items.find((i) => i.id === table.id)?.rotation).toBe((table.rotation + 450) % 360)
  await page.locator('#undo').click()
  expect(await current(page)).toEqual(moved)
  await page.locator('#redo').click()
  expect(await current(page)).toEqual(rotated)

  await page.locator('#objects').click()
  await page.locator('[data-kind="chair"]').click()
  const added = (await current(page)).items
  expect(added).toHaveLength(moved.items.length + 1)
  expect(added.at(-1)?.kind).toBe('chair')
  await page.locator('#replace').click()
  await page.locator('[data-kind="sideTable"]').click()
  expect((await current(page)).items.at(-1)).toMatchObject({
    id: added.at(-1)?.id,
    kind: 'sideTable',
  })
  await page.locator('#delete-item').click()
  expect(await current(page)).toEqual(rotated)
})

test.describe('сенсорный редактор', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })

  test('щипок над мебелью и стенами меняет масштаб без записи в историю', async ({ page }) => {
    await page.goto('/')
    const xy = await openEditor(page)
    const cdp = await page.context().newCDPSession(page)
    const touch = (
      type: 'touchStart' | 'touchMove' | 'touchEnd',
      ...touchPoints: { id: number; x: number; y: number }[]
    ) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    async function pinch([x, y]: [number, number]) {
      const first = { id: 1, x, y }
      const second = { id: 2, x: x + 90, y: y + 10 }
      await touch('touchStart', first)
      await touch('touchStart', first, second)
      await touch('touchMove', { ...first, x: x + 8 }, { ...second, x: x + 82 })
      await touch('touchEnd')
    }
    await page.locator('#objects').tap()
    const [x, y] = xy(1920, 3975)
    await touch('touchStart', { id: 1, x, y })
    await touch('touchMove', { id: 1, x: x + 2, y })
    await touch('touchEnd')
    await expect(page.locator('#undo')).toBeDisabled()
    await pinch(xy(1920, 3975))
    await expect(page.locator('#edit-body h3')).toHaveText('Журнальный стол')
    await expect(page.locator('#undo')).toBeDisabled()
    const target = page.locator('#marks .editor-target')
    await expect
      .poll(async () => Number(await target.getAttribute('width')) || Infinity)
      .toBeLessThan(xy(800, 0)[0] - xy(0, 0)[0])
    await page.locator('#walls').tap()
    await pinch(xy(1890, 1660))
    await expect(page.locator('#cancel-draw')).toHaveCount(0)
    await expect(page.locator('#undo')).toBeDisabled()
  })

  test('отделка, перегородки, восстановление после перезагрузки и сброс', async ({ page }) => {
    await page.goto('/')
    const xy = await openEditor(page)
    const floor = page.locator('[data-floor="tile"]')
    const color = page.locator('[data-color="#c6d1c0"]')
    await floor.tap()
    await color.tap()
    await page.locator('#walls').tap()
    await page.touchscreen.tap(...xy(2000, 2860))
    await page.locator('#remove-wall').tap()
    await page.touchscreen.tap(...xy(1480, 1640))
    await expect(page.locator('#cancel-draw')).toBeVisible()
    await page.touchscreen.tap(...xy(2340, 1640))
    const changed = await current(page)
    expect(changed).toMatchObject({
      wallColor: '#c6d1c0',
      floors: { living: 'tile' },
      removed: ['living-north'],
      partitions: [{ axis: 'x', thickness: 100 }],
    })
    await page.locator('#variants').tap()
    await page.getByLabel('Название варианта').fill('Новая кухня')
    await page.locator('#save').tap()
    await expect(page.locator('#use-0')).toHaveText('Новая кухня')

    await page.reload()
    await openEditor(page)
    await expect(floor).toHaveAttribute('aria-pressed', 'true')
    await expect(color).toHaveAttribute('aria-pressed', 'true')
    await page.locator('#variants').tap()
    await page.locator('#restore').tap()
    expect(await current(page)).toEqual({
      ...changed,
      wallColor: '#fff9ee',
      floors: {},
      removed: [],
      partitions: [],
    })
    await page.locator('#use-0').tap()
    expect(await current(page)).toEqual(changed)
    await page.locator('#forget-0').tap()
    await expect(page.locator('#forget-0')).toHaveText('Подтвердить')
    await page.getByLabel('Название варианта').fill('Вторая копия')
    await page.locator('#save').tap()
    await expect(page.locator('#use-0')).toHaveText('Вторая копия')
    await page.locator('#forget-0').tap()
    await expect(page.locator('#forget-0')).toHaveText('Подтвердить')
    await expect(page.locator('#use-1')).toHaveText('Новая кухня')
    await page.locator('#forget-0').tap()
    await expect(page.locator('#use-0')).toHaveText('Новая кухня')
    await page.locator('#done').tap()
    await expect(page.locator('#editor')).toBeHidden()
    await expect(page.locator('#cut')).toHaveAttribute('aria-pressed', 'true')
  })
})
