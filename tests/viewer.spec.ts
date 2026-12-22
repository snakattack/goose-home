import { expect, test } from '@playwright/test'

test.beforeEach(async ({ page }) => {
  page.on('pageerror', (error) => {
    throw error
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error') throw new Error(msg.text())
  })
  page.on('response', (response) => expect(response.status(), response.url()).toBeLessThan(400))
  await page.goto('/')
  await expect(page.locator('#loading')).toBeHidden()
  await expect(page.locator('#cut')).toHaveAttribute('aria-pressed', 'true')
})

test.describe('выбор комнаты в разрезе', () => {
  test.use({ viewport: { width: 1270, height: 800 } })

  test('нажатие на телевизор в наклонном разрезе выбирает гостиную', async ({ page }) => {
    await page.mouse.click(476, 280)
    await expect(page.locator('#selection strong')).toHaveText('Кухня-гостиная')
  })
})

test('слои, высота среза и измерение по двум точкам', async ({ page }) => {
  const height = page.locator('#height')
  await height.focus()
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('#height-value')).toHaveText('1,20 м')
  await page.locator('#layers').click()
  for (const name of ['Мебель', 'Декор', 'Названия комнат']) {
    const box = page.getByRole('checkbox', { name })
    await box.click()
    await expect(box).toBeChecked({ checked: name === 'Названия комнат' })
  }
  await page.locator('#close').click()
  await expect(page.locator('#labels')).toBeVisible()
  await expect(page.locator('#labels .label:visible small:visible')).toHaveCount(0)
  await page.locator('#layers').click()
  await page.getByRole('checkbox', { name: 'Площади' }).click()
  await page.getByRole('checkbox', { name: 'Названия комнат' }).click()
  await page.locator('#close').click()
  await expect(page.locator('#labels .label:visible span:visible')).toHaveCount(0)
  await expect(page.locator('#labels .label:visible small:visible').first()).toBeVisible()
  await page.locator('#measure').click()
  await expect(page.locator('#plan')).toHaveAttribute('aria-pressed', 'true')
  await page.mouse.click(415, 250)
  await page.mouse.click(565, 250)
  const length = page.locator('#marks .readout text')
  await expect(length).toHaveText(/^\d+,\d\d м$/)
  // In the default 1280×720 viewport 150 screen pixels span about 3.6 m.
  const distance = Number.parseFloat((await length.textContent())!.replace(',', '.'))
  expect(distance).toBeGreaterThan(3.5)
  expect(distance).toBeLessThan(3.7)
  await expect(page.locator('.endpoint')).toHaveCount(2)
  await page.keyboard.press('Escape')
  await expect(page.locator('#cut')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.endpoint')).toHaveCount(0)
})

test('план сохраняет ориентацию при быстром масштабировании и показывает размеры', async ({
  page,
}) => {
  await page.evaluate(() => {
    document.getElementById('plan')!.click()
    document.getElementById('plus')!.click()
  })
  await page.locator('#layers').click()
  await page.getByRole('checkbox', { name: 'Размеры, мм' }).click()
  await page.locator('#close').click()
  await expect(page.locator('#marks')).toContainText('4190')
  await expect(page.locator('#marks .opening').first()).toHaveText('1410')
  const overlaps = await page.locator('#labels .label:visible').evaluateAll((labels) => {
    const sizes = Array.from(document.querySelectorAll('#marks .dim text'), (text) =>
      text.getBoundingClientRect(),
    )
    return labels
      .filter((label) => {
        const box = label.getBoundingClientRect()
        return sizes.some(
          (s) =>
            box.right > s.left && box.left < s.right && box.top < s.bottom && box.bottom > s.top,
        )
      })
      .map((label) => label.textContent)
  })
  expect(overlaps).toEqual([])
  const positions = await page
    .locator('#labels button')
    .evaluateAll((buttons) => buttons.map((b) => b.getBoundingClientRect().x))
  expect(Math.abs(positions[0] - positions[2])).toBeLessThan(25)
  await page.locator('#labels .label', { hasText: 'Спальня' }).click()
  await expect(page.locator('#selection')).toContainText('14,15 м²')
  await page.locator('#enter-room').click()
  await expect(page.locator('#map span')).toHaveText('Спальня')
  await page.locator('#rooms').click()
  await page.locator('#panel button', { hasText: 'Лоджия' }).click()
  await expect(page.locator('#map span')).toHaveText('Лоджия')
  await page.locator('#leave').click()
  await expect(page.locator('#plan')).toHaveAttribute('aria-pressed', 'true')
})

test('прогулка, управление с клавиатуры, вечерний свет и качество', async ({ page }) => {
  await page.locator('#settings').click()
  await page.locator('#panel button', { hasText: 'Мобильное' }).last().click()
  expect(await page.evaluate(() => localStorage.getItem('goose-quality'))).toBe('mobile')
  await page.locator('#walk').click()
  await expect(page.locator('#map span')).toHaveText('Прихожая')
  await page.keyboard.press('h')
  await expect(page.locator('#map')).toBeHidden()
  const marker = page.locator('#position')
  const start = await marker.getAttribute('transform')
  await page.keyboard.down('w')
  await expect(marker).not.toHaveAttribute('transform', start!)
  await page.keyboard.up('w')
  await page.keyboard.press('Escape')
  await expect(page.locator('#map')).toBeVisible()
  await page.locator('#entry').click()
  await expect(marker).toHaveAttribute('transform', start!)
  await page.locator('#night').click()
  await expect(page.locator('body')).toHaveClass(/night/)
  await page.locator('#day').click()
  await page.keyboard.press('Escape')
  await expect(page.locator('#cut')).toHaveAttribute('aria-pressed', 'true')
})

test('на максимальном качестве после остановки видны изменения света и комнаты', async ({
  page,
}) => {
  test.slow(true, 'На программном WebGL три серии кадров с отражениями занимают больше минуты')
  await page.setViewportSize({ width: 860, height: 570 })
  await page.locator('#settings').click()
  await page.locator('#panel button', { hasText: 'Максимальное' }).last().click()
  await page.locator('#walk').click()
  await page.locator('#rooms').click()
  await page.locator('#panel button', { hasText: 'Ванная' }).click()
  const scene = page.locator('#scene')
  async function settled() {
    await page.keyboard.press('h')
    await expect(page.locator('#map')).toBeHidden()
    // Allow the idle delay and all four additional frames, including on software WebGL.
    const error = await scene.evaluate(async (canvas: HTMLCanvasElement) => {
      const frame = () => new Promise(requestAnimationFrame)
      const end = performance.now() + 400
      while (performance.now() < end) await frame()
      for (let i = 0; i < 6; i++) await frame()
      return canvas.getContext('webgl2')!.getError()
    })
    expect(error).toBe(0)
    const image = await scene.screenshot()
    await page.keyboard.press('h')
    return image
  }
  const day = await settled()
  await page.locator('#night').click()
  const night = await settled()
  expect(night.equals(day)).toBe(false)
  await page.locator('#rooms').click()
  await page.locator('#panel button', { hasText: 'Кухня-гостиная' }).click()
  await page.locator('#day').click()
  await expect(page.locator('#map span')).toHaveText('Кухня-гостиная')
  const living = await settled()
  expect(living.equals(day)).toBe(false)
  expect(living.equals(night)).toBe(false)
})

test.describe('управление на телефоне', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  test('сенсорный джойстик и выбор комнаты', async ({ page }) => {
    await page.locator('#walk').tap()
    const stick = page.locator('#stick')
    await expect(stick).toBeVisible()
    await page.locator('#settings').tap()
    await page.locator('#panel button', { hasText: 'Скрыть панели' }).tap()
    await expect(page.locator('#walkbar')).toBeHidden()
    await expect(stick).toBeVisible()
    await page.locator('#show-ui').tap()
    await expect(page.locator('#walkbar')).toBeVisible()
    const bounds = (await stick.boundingBox())!
    const marker = page.locator('#position')
    const start = await marker.getAttribute('transform')
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: bounds.x + bounds.width / 2, y: bounds.y + 18 }],
    })
    await expect(marker).not.toHaveAttribute('transform', start!)
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.locator('#map').tap()
    await page.locator('#panel button', { hasText: 'Детская сына' }).tap()
    await expect(page.locator('#map span')).toHaveText('Детская сына')
    await page.locator('#rooms').tap()
    await page.locator('#panel button', { hasText: 'Коридор' }).tap()
    await expect(page.locator('#map span')).toHaveText('Коридор')
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: 45, y: 320 }],
    })
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: 341, y: 320 }],
    })
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    const action = page.locator('#door-action span')
    await expect(action).toHaveText('Закрыть дверь')
    await action.tap()
    await expect(action).toHaveText('Открыть дверь')
    await page.keyboard.press('e')
    await expect(action).toHaveText('Закрыть дверь')
    await page.locator('#leave').tap()
    await expect(stick).toBeHidden()
    await expect(action).toBeHidden()
  })

  test('редактор не закрывает план на маленьком экране', async ({ page }) => {
    await page.locator('#edit').tap()
    await page.locator('#finish').tap()
    for (const [width, height] of [
      [320, 568],
      [667, 375],
      [844, 390],
    ]) {
      await page.setViewportSize({ width, height })
      const target = page.locator('#marks .editor-target').first()
      await expect
        .poll(async () => {
          const a = await target.boundingBox(),
            b = await page.locator('#editor').boundingBox()
          return a && b && (a.x + a.width < b.x || a.y + a.height < b.y)
        })
        .toBe(true)
    }
    await page.locator('#settings').tap()
    await page.locator('#close').tap()
    await expect(page.locator('#editor')).toBeVisible()
  })

  test('джойстик и мини-карта свободны на коротком экране', async ({ page }) => {
    await page.locator('#walk').tap()
    for (const [width, height] of [
      [320, 568],
      [410, 320],
      [552, 350],
    ]) {
      await page.setViewportSize({ width, height })
      const stick = (await page.locator('#stick').boundingBox())!
      const bar = (await page.locator('#walkbar').boundingBox())!
      const map = (await page.locator('#map').boundingBox())!
      const top = (await page.locator('#modes').boundingBox())!
      expect(stick.y + stick.height).toBeLessThan(bar.y)
      expect(map.y).toBeGreaterThan(top.y + top.height)
    }
  })
})
