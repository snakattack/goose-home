import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { expect, test } from '@playwright/test'

test('автономная квартира работает из одного файла без сети', async ({ page, context }) => {
  const file = pathToFileURL(resolve('portable/Goose-Home.html')).href
  const errors: string[] = []
  page.on('request', (request) => {
    const url = request.url()
    if (url !== file && !url.startsWith('blob:') && !url.startsWith('data:'))
      errors.push(url.slice(0, 200))
  })
  page.on('pageerror', (error) => errors.push(error.message.slice(0, 200)))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text().slice(0, 200))
  })
  await context.setOffline(true)
  await page.goto(file)
  await expect(page.locator('#loading')).toBeHidden({ timeout: 30000 })
  await expect(page.locator('#cut')).toHaveAttribute('aria-pressed', 'true')
  await page.locator('#plan').click()
  await page.locator('#edit').click()
  await page.locator('#finish').click()
  await expect(page.locator('[data-floor]')).toHaveCount(4)
  await page.locator('#done').click()
  await page.locator('#walk').click()
  await page.locator('#rooms').click()
  await page.locator('#panel button', { hasText: 'Кухня-гостиная' }).click()
  await expect(page.locator('#map span')).toHaveText('Кухня-гостиная')
  await expect(page.locator('header img')).toHaveJSProperty('complete', true)
  expect(
    await page.locator('header img').evaluate((image: HTMLImageElement) => image.naturalWidth),
  ).toBeGreaterThan(0)
  expect(errors).toEqual([])
})
