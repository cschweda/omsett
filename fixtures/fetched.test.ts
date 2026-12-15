// Samples too large to keep in the repository are fetched (fixtures/_tools/fetch-samples.mjs).
// `pnpm test` fetches any that are missing before it starts; this says so plainly where a test
// was started some other way, and holds every one to the bytes samples.json names.
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { readFile } from 'node:fs/promises'
import { formatById, registry } from '@omsett/registry'
import { describe, expect, it } from 'vitest'
import manifest from './_traps/manifest.json'
import samples from './_fetched/samples.json'

describe('samples that are fetched', () => {
  for (const sample of samples) {
    it(`${sample.file} is here, and is the file named (${sample.camera})`, async () => {
      const bytes = await readFile(new URL(`./${sample.file}`, import.meta.url)).catch(() => null)
      expect(bytes, `${sample.file} has not been fetched. Run: pnpm samples:fetch`).not.toBeNull()
      expect(createHash('sha256').update(bytes!).digest('hex')).toBe(sample.sha256)
      expect(bytes!.length).toBe(sample.bytes)
    })
  }

  it('each is of a format in the registry, may be passed on freely, and is fetched over HTTPS', () => {
    for (const sample of samples) {
      expect(formatById(registry, sample.format), sample.format).toBeDefined()
      expect(sample.licence).toBe('CC0-1.0')
      expect(sample.url).toMatch(/^https:\/\//)
      expect(sample.sha256).toMatch(/^[0-9a-f]{64}$/)
    }
  })

  it('every one is fuzzed by a job in CI, since the unit tests leave them to it', async () => {
    const workflow = await readFile(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8')
    const listed = /formats: \[([^\]]+)\]/.exec(workflow)![1]!.replace(/['\s]/g, '').split(',')
    expect(listed.sort()).toEqual(samples.map((sample) => sample.format).sort())
    expect(workflow).toMatch(/needs: \[[^\]]*\bfuzz-raw\b/)
  })

  it('none of them, and no trap cut from one, is kept in the repository', () => {
    const paths = [...samples.map((sample) => `fixtures/${sample.file}`), ...manifest.filter((trap) => trap.fetched).map((trap) => `fixtures/_traps/${trap.file}`)]
    expect(paths.length).toBeGreaterThan(samples.length)
    // Every one is ignored by git: `check-ignore` prints each path it would ignore.
    const ignored = execFileSync('git', ['check-ignore', ...paths], { cwd: new URL('..', import.meta.url), encoding: 'utf8' }).trim().split('\n')
    expect(ignored.sort()).toEqual(paths.sort())
  })
})
