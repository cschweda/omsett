import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import AxeBuilder from '@axe-core/playwright'
import { detect, KNOWN_BY_NAME } from '@omsett/detect'
import { registry } from '@omsett/registry'
import { expect, type Page } from '@playwright/test'

export const FIXTURE = fileURLToPath(new URL('../fixtures/png/sample.png', import.meta.url))

/** Records everything the page asks the network for, and every CSP complaint. */
export async function watch(page: Page) {
  const requests: Array<{ url: string; method: string; hasBody: boolean }> = []
  const violations: string[] = []
  const responses: Array<{ url: string; csp: string }> = []
  page.on('response', (response) => {
    responses.push({ url: response.url(), csp: response.headers()['content-security-policy'] ?? '' })
  })
  page.on('request', (request) => {
    requests.push({ url: request.url(), method: request.method(), hasBody: request.postData() !== null })
  })
  page.on('console', (message) => {
    if (/content security policy|content-security-policy/i.test(message.text())) violations.push(message.text())
  })
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      console.error(`Content Security Policy violation: ${event.violatedDirective} ${event.blockedURI}`)
    })
  })
  return { requests, violations, responses }
}

/** Nothing leaves the origin: no request elsewhere, no request with a body, no CSP violation. */
export function expectPrivate(page: Page, seen: Awaited<ReturnType<typeof watch>>) {
  const origin = new URL(page.url()).origin
  const elsewhere = seen.requests.filter((r) => /^https?:/.test(r.url) && new URL(r.url).origin !== origin)
  expect(elsewhere, 'requests to another origin').toEqual([])
  expect(
    seen.requests.filter((r) => r.hasBody),
    'requests carrying a body',
  ).toEqual([])
  expect(seen.violations, 'CSP violations').toEqual([])
}

export async function open(page: Page, path = '/') {
  await page.goto(path)
  // The picker is live once the engine worker has answered its availability probe.
  await expect(page.getByRole('radiogroup')).toBeVisible()
  await expect(page.getByTestId('sample')).toHaveText(/Try a sample \w+/)
}

/** Whether a file of this name is of a format that only a name can tell (`KNOWN_BY_NAME`). */
const named = (name: string) => registry.formats.some((format) => KNOWN_BY_NAME.has(format.id) && format.extensions.includes(name.split('.').pop() ?? ''))

/** Read a finished download and describe it from its bytes alone. */
export async function describeDownload(page: Page, click: () => Promise<void>) {
  const [download] = await Promise.all([page.waitForEvent('download'), click()])
  const path = await download.path()
  const bytes = await readFile(path)
  // Markdown, Fountain, plain text and writing in marks are known by name alone, so for those the name is given.
  const name = download.suggestedFilename()
  const found = await detect(new Blob([bytes]), registry.formats, named(name) ? name : undefined)
  return { name, bytes, found }
}

export async function describeFixture() {
  const bytes = await readFile(FIXTURE)
  return { bytes, found: await detect(new Blob([bytes]), registry.formats) }
}

export async function expectNoSeriousViolations(page: Page, label: string) {
  const { violations } = await new AxeBuilder({ page }).analyze()
  const serious = violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)
  expect(serious, `axe, ${label}`).toEqual([])
}

/** Choose a format: from the large tiles, or from the folded list of more formats, opened first. */
export async function choose(page: Page, id: string) {
  const choice = page.locator(`[role="radio"][data-format="${id}"]`)
  await expect(choice).toBeAttached()
  if (!(await choice.isVisible())) await page.getByTestId('more-formats').click()
  await choice.click()
}
