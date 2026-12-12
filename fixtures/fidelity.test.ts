// The fidelity traps: ordinary documents, each built to lead a reader into the wrong Markdown
// (fixtures/_tools/make-fidelity.py). The traps in `_traps` ask whether a file can hurt the app;
// these ask whether what comes out is right. Each is converted as the app converts it, by the
// route and the default choices the registry gives, and its Markdown is held to the file beside
// it, word for word. It is then read back by a CommonMark reader with GitHub's tables, as the
// editor it goes on to will read it, and must have the shape the expected file has.
//
// After a deliberate change to how Markdown is written: `pnpm fidelity:update` rewrites the
// expected files, and the difference is read before it is committed. It shows what the change
// did to documents built to be hard.
import { readFile, writeFile } from 'node:fs/promises'
import { createNodeEngines } from '@omsett/engines/node'
import { createRouter, deriveEdges, formatById, registry } from '@omsett/registry'
import { describe, expect, it } from 'vitest'
import manifest from './_fidelity/manifest.json'
import { markdownOf } from './markdown-zip'

const engines = createNodeEngines()
const router = createRouter(registry)
const derived = deriveEdges(registry)
const UPDATE = Boolean(process.env.OMSETT_UPDATE_FIDELITY)
const at = (name: string) => new URL(`./_fidelity/${name}`, import.meta.url)

/** The file converted, step by step along the route the app would take: to Markdown, unless the case says otherwise. */
async function converted(name: string, to = 'md', as?: string): Promise<string> {
  const ending = name.split('.').pop()!
  const from = as ?? registry.formats.find((format) => format.extensions.includes(ending))!.id
  let outputs = [{ name, format: from, blob: new Blob([await readFile(at(name))]) }]
  for (const edge of router.route(from, to)!.edges) {
    const candidate = derived.edge(edge.from, edge.to)!.candidates.find((c) => c.engine in engines)!
    outputs = await engines[candidate.engine]!.convert({
      blob: outputs[0]!.blob,
      name,
      from: formatById(registry, edge.from)!,
      to: formatById(registry, edge.to)!,
      options: candidate.defaultOptions,
      signal: new AbortController().signal,
      onProgress: () => {},
    })
  }
  return (await markdownOf(outputs[0]!, to)).blob.text()
}

/** The words of a page, in order, with nothing between them but single spaces: what a reader reads. */
function wordsOf(html: string): string {
  return (/<body[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html)
    .replace(/<[^>]*>/g, ' ')
    .replaceAll('&#x26;', '&').replaceAll('&amp;', '&').replaceAll('&#x3C;', '<').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&#39;', "'")
    .replace(/\s+/g, ' ')
    .trim()
}

/** What a CommonMark reader with GitHub's tables and footnotes makes of the Markdown. */
async function shapeOf(markdown: string) {
  const [{ unified }, parse, gfm] = await Promise.all([import('unified'), import('remark-parse'), import('remark-gfm')])
  const counts = { heading: 0, listItem: 0, table: 0, tableRow: 0, link: 0, footnoteDefinition: 0 }
  const pending: Array<{ type: string; children?: unknown[] }> = [unified().use(parse.default).use(gfm.default).parse(markdown)]
  while (pending.length > 0) {
    const node = pending.pop()!
    if (node.type in counts) counts[node.type as keyof typeof counts]++
    pending.push(...((node.children ?? []) as typeof pending))
  }
  return counts
}

describe('fidelity traps: documents built to come out wrong', () => {
  it('every case has its expected file, and every expected file a case', async () => {
    const { readdir } = await import('node:fs/promises')
    const sources = new Set(manifest.map((entry) => entry.file))
    const files = (await readdir(at(''))).filter((name) => name !== 'manifest.json' && !name.startsWith('.') && !sources.has(name))
    if (!UPDATE) expect(files.sort()).toEqual(manifest.map((entry) => entry.expect).sort())
  })

  for (const entry of manifest as Array<{ file: string; expect: string; why: string; to?: string }>) {
    it(`${entry.file}${entry.to ? ` → ${entry.to}` : ''}: ${entry.why}`, async () => {
      const written = await converted(entry.file, entry.to)
      if (UPDATE) await writeFile(at(entry.expect), written)
      const expected = await readFile(at(entry.expect), 'utf8')
      expect(written).toBe(expected)
      if (entry.to) {
        // Written in marks, and read back by the reader of those marks: every word of the page
        // comes back as it was written, in order, and none has become a mark.
        const back = wordsOf(await converted(entry.expect, 'html', entry.to))
        const source = wordsOf(await readFile(at(entry.file), 'utf8'))
        expect(back).toBe(source)
        return
      }
      // Nothing an editor would show as a code where a person typed a character.
      expect(written).not.toMatch(/&#x?[\da-f]+;/i)
      // Read back, it has the shape it was written with: what a reader of the text sees as a
      // heading, a list item or a table row is one in the Markdown.
      const shape = await shapeOf(written)
      expect(shape.heading, 'headings').toBe((expected.match(/^#{1,6} /gm) ?? []).length)
      expect(shape.tableRow, 'table rows').toBe((expected.match(/^\|.*\|$/gm) ?? []).length - shape.table)
    })
  }
})
