import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { trapGroups } from '../app/utils/trap-groups'

// The Trap files and Trust pages list the traps under the name of their group. A group with no
// name there is left off both pages without a word, which only the browser tests used to notice.
describe('the kinds of trap file', () => {
  it('names every group the manifest has, and no group it does not', () => {
    const manifest = JSON.parse(readFileSync(new URL('../../../fixtures/_traps/manifest.json', import.meta.url), 'utf8')) as Array<{ group: string }>
    expect(Object.keys(trapGroups).sort()).toEqual([...new Set(manifest.map((trap) => trap.group))].sort())
  })
})
