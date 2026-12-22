import { expect, test } from '@playwright/test'

test.use({ javaScriptEnabled: false })

test('логотип и надпись загрузки по центру экрана до запуска приложения', async ({ page }) => {
  await page.goto('/')
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [844, 390],
  ]) {
    await page.setViewportSize({ width, height })
    const logo = await page.locator('#loading img').boundingBox()
    const text = await page.locator('#loading span').boundingBox()
    if (!logo || !text) throw new Error('Прелоадер не виден')
    for (const box of [logo, text]) {
      expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(1)
    }
    expect(Math.abs((logo.y + text.y + text.height - height) / 2)).toBeLessThan(1)
  }
})
