import { expect, test } from '@playwright/test'

// A first visit, as a recruiter would make it: a fresh browser, nothing
// cached. Each test gets its own context, so nothing carries over.

// Uncaught exceptions on a page fail the test that caused them.
function collectErrors(page) {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  return errors
}

test('the Room reaches its Start card, compiled once, and opens the Portfolio', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/')

  // The Loader ends in the Start card once the Room is built.
  const start = page.locator('.room-start')
  await expect(start).toBeVisible({ timeout: 200_000 })

  // After its first frame, the Room counts the materials the frame had to
  // compile shaders for, because build() had compiled them for another
  // state. Every one of them stalls a first visit: with three.js's retired
  // shadow type the count here is 151, and on a laptop the Start card waited
  // twenty seconds longer.
  const stage = page.locator('.room-stage')
  await expect(stage).toHaveAttribute('data-late-shaders', /\d+/)
  expect(await stage.getAttribute('data-late-shaders'), 'materials compiled late by the first frame').toBe('0')

  // Start: the camera goes in and the Screen boots into the Portfolio.
  await start.getByRole('button').first().click()
  const portfolio = page.frameLocator('iframe').locator('.sc-name')
  await expect(portfolio).toHaveText('Oscar Hunaut', { timeout: 60_000 })

  expect(errors, 'uncaught exceptions').toEqual([])
})

test('the plain version opens with its content', async ({ page }) => {
  const errors = collectErrors(page)
  await page.goto('/classic.html')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Oscar Hunaut')
  expect(errors, 'uncaught exceptions').toEqual([])
})
