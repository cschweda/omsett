// One Convert button: a format is chosen by pressing it, what converting to it keeps and loses
// is said once beneath the formats, and Convert converts. Several formats, one after another,
// leave their results together. And the reason an unavailable format is unavailable, on hover
// and on a press.
import { expect, test, type Page } from '@playwright/test'
import { FIXTURE, choose, open } from './helpers'

/** Choose a format, from the tiles or the folded list, and convert to it. */
async function convertTo(page: Page, id: string) {
  const choice = page.locator(`[role="radio"][data-format="${id}"]`)
  if (!(await choice.isVisible())) await page.getByTestId('more-formats').click()
  await choice.click()
  await page.getByTestId('convert').click()
}

test('a format is chosen, then converted to with the one button, and results for several formats sit together', async ({ page }) => {
  await open(page)
  // Before a file there is nothing to convert, and no button for it.
  await expect(page.getByTestId('convert')).toHaveCount(0)
  await expect(page.getByTestId('convert-to')).toHaveCount(0)
  await page.locator('#file-input').setInputFiles(FIXTURE)

  // Choosing says what converting keeps and loses, once, beneath the formats; the tiles do not.
  await choose(page, 'jpeg')
  await expect(page.getByTestId('target-notes')).toContainText('Transparency will be flattened to white.')
  await expect(page.locator('[role="radio"][data-format="jpeg"]')).not.toContainText('Transparency')
  await expect(page.getByTestId('convert')).toHaveText('Convert to JPEG')

  await convertTo(page, 'webp')
  await expect(page.getByTestId('download')).toHaveCount(1)
  await expect(page.locator('[role="radio"][data-format="webp"]')).toHaveAttribute('aria-checked', 'true')
  await expect(page.getByTestId('download')).toHaveAttribute('download', 'sample.webp')

  // A second format adds its result beside the first.
  await convertTo(page, 'jpeg')
  await expect(page.getByTestId('download')).toHaveCount(2)
  await expect(page.getByTestId('download').nth(0)).toHaveAttribute('download', 'sample.webp')
  await expect(page.getByTestId('download').nth(1)).toHaveAttribute('download', 'sample.jpg')
  await expect(page.getByTestId('download-all')).toHaveText('Download all 2 as a ZIP')

  // The same format again replaces its own result and leaves the other alone.
  await convertTo(page, 'webp')
  await expect(page.locator('.file-card[data-status="done"]')).toHaveCount(1)
  await expect(page.getByTestId('download')).toHaveCount(2)
  await expect(page.getByTestId('download').nth(0)).toHaveAttribute('download', 'sample.webp')

  // A format from the folded list works the same way.
  await convertTo(page, 'bmp')
  await expect(page.getByTestId('download')).toHaveCount(3, { timeout: 60_000 })

  // Removing the file takes its results with it.
  await page.locator('.file-card').getByRole('button', { name: /Remove/ }).click()
  await expect(page.getByTestId('download')).toHaveCount(0)
})

test('the button waits while a conversion is running', async ({ page }) => {
  await open(page, '/?slow=1500')
  await page.locator('#file-input').setInputFiles(FIXTURE)
  await convertTo(page, 'webp')
  await expect(page.getByTestId('convert')).toBeDisabled()
  await expect(page.getByTestId('download')).toHaveCount(1, { timeout: 20_000 })
  await expect(page.getByTestId('convert')).toBeEnabled()
})

test('the formats beyond the first few fold under one line, and open for a choice among them', async ({ page }) => {
  await open(page)
  await page.locator('#file-input').setInputFiles(FIXTURE)
  const more = page.getByTestId('more-formats')
  await expect(more).toContainText('More formats')
  await expect(page.locator('[role="radio"][data-format="bmp"]')).toBeHidden()
  await more.click()
  await choose(page, 'bmp')
  // Folded again, it opens itself: the chosen format is never out of sight.
  await choose(page, 'webp')
  await more.click()
  await expect(page.locator('[role="radio"][data-format="bmp"]')).toBeHidden()
})

test('a format that is not available says why, on hover and when pressed', async ({ page }) => {
  await open(page)
  await page.locator('#file-input').setInputFiles(FIXTURE)
  await page.getByTestId('more-formats').click()
  const heic = page.locator('[role="radio"][data-format="heic"]')
  await expect(heic).toHaveAttribute('aria-disabled', 'true')

  // Hovered, as with a mouse: the reason in a tooltip.
  await heic.scrollIntoViewIfNeeded()
  await heic.hover()
  await expect(page.getByRole('tooltip')).toContainText('HEIC can be read but not written')

  // Pressed, as on a phone: the reason is written out beneath the list.
  await expect(page.getByTestId('why')).toHaveCount(0)
  // The test tool will not press what is marked unavailable; a finger will.
  await heic.click({ force: true })
  await expect(page.getByTestId('why')).toHaveText('HEIC can be read but not written.')
  // Nothing was chosen by it.
  await expect(heic).toHaveAttribute('aria-checked', 'false')
  await expect(page.getByTestId('convert')).toBeDisabled()
})

test('the tooltip sits above with room, below without, stands out from the page, and wraps', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 700 })
  await open(page)
  await page.locator('#file-input').setInputFiles(FIXTURE)
  await page.getByTestId('more-formats').click()
  const heic = page.locator('[role="radio"][data-format="heic"]')
  const tip = page.getByRole('tooltip').locator('xpath=ancestor-or-self::*[contains(@class,"tile-tip")]').first()

  // In the middle of the window there is room above, and that is where it goes.
  await heic.evaluate((element) => element.scrollIntoView({ block: 'center' }))
  await heic.hover()
  await expect(tip).toBeVisible()
  await expect(tip).toHaveAttribute('data-side', 'top')
  // It is placed a moment after it appears, so its place is asked for until it has one.
  const rowTop = (await heic.boundingBox())!.y
  await expect.poll(async () => ((box) => box.y + box.height)((await tip.boundingBox())!)).toBeLessThanOrEqual(rowTop + 1)
  await expect.poll(async () => (await tip.boundingBox())!.y).toBeGreaterThanOrEqual(0)
  const middle = { tip: (await tip.boundingBox())! }

  // Its ground is not the page's, and it has a line round it.
  const look = await tip.evaluate((element) => {
    const style = getComputedStyle(element)
    return { ground: style.backgroundColor, page: getComputedStyle(document.body).backgroundColor, line: style.borderTopWidth, radius: style.borderTopLeftRadius }
  })
  expect(look.ground).not.toBe(look.page)
  expect(look.line).toBe('1px')
  expect(look.radius).toBe('0px')
  // A long explanation is several short lines: narrow, and taller than one line of text.
  expect(middle.tip.width).toBeLessThanOrEqual(17 * 16 + 2)
  expect(middle.tip.height).toBeGreaterThan(60)

  // At the very top of the window there is no room above, so it goes below.
  await page.mouse.move(0, 0)
  await expect(page.getByRole('tooltip')).toHaveCount(0)
  await heic.evaluate((element) => element.scrollIntoView({ block: 'start' }))
  await heic.hover()
  await expect(tip).toBeVisible()
  await expect(tip).toHaveAttribute('data-side', 'bottom')
  const row = (await heic.boundingBox())!
  await expect.poll(async () => (await tip.boundingBox())!.y).toBeGreaterThanOrEqual(row.y + row.height - 1)
  // Whichever side it is on, all of it is on the screen.
  await expect(tip).toBeInViewport({ ratio: 1 })
})
