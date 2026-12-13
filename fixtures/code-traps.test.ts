// The code traps, in every combination. Each carries the same adversarial payload wherever its
// format holds text (fixtures/_tools/make-traps.py, "code"). traps.test.ts converts each to one
// format; this converts each to every format its kind can become, so that what is written is
// tested against hostile input as thoroughly as what is read.
//
// For every pair, one of two things must happen: the conversion is refused with an ordinary
// error, or it produces a real file of the format asked for. Either way nothing in the payload
// ran, and a result that a browser would open holds no live script.
import { readFile } from 'node:fs/promises'
import { detect, MAX_PIXELS } from '@omsett/detect'
import { createNodeEngines } from '@omsett/engines/node'
import { createRouter, deriveEdges, formatById, registry, type Format } from '@omsett/registry'
import { afterEach, describe, expect, it } from 'vitest'
import manifest from './_traps/manifest.json'
import { markdownOf } from './markdown-zip'
import { expectNoCodeRan } from './traps.test'

const engines = createNodeEngines()
const router = createRouter(registry)
const derived = deriveEdges(registry)

type Outputs = Awaited<ReturnType<NonNullable<(typeof engines)[string]>['convert']>>

/**
 * The first step of a trap's roads, kept while that trap is being tried. A trap goes to every
 * format it can become, and most of those roads begin with the same step (a camera raw file
 * is developed to a PNG, then written as each picture format). That step is the same work on
 * the same bytes each time, and for a raw file it is seconds: done once, and its result, or
 * its refusal, used for every road that begins with it. Every later step is done every time.
 */
const firstSteps = { trap: '', done: new Map<string, Promise<Outputs>>() }

async function convert(blob: Blob, name: string, from: Format, to: Format) {
  let outputs: Outputs = [{ name, format: from.id, blob }]
  if (firstSteps.trap !== name) {
    firstSteps.trap = name
    firstSteps.done.clear()
  }
  const edges = router.route(from.id, to.id)!.edges
  for (const [step, edge] of edges.entries()) {
    const candidate = derived.edge(edge.from, edge.to)!.candidates.find((c) => c.engine in engines)!
    const source = outputs[0]!.blob
    const run = () => engines[candidate.engine]!.convert({
      blob: source,
      name,
      from: formatById(registry, edge.from)!,
      to: formatById(registry, edge.to)!,
      options: candidate.defaultOptions,
      maxPixels: MAX_PIXELS,
      signal: new AbortController().signal,
      onProgress: () => {},
    })
    // Only a first step that another follows is kept: the last step is what the test is about.
    const key = `${edge.from}>${edge.to} ${candidate.engine} ${JSON.stringify(candidate.defaultOptions)}`
    if (step === 0 && edges.length > 1) {
      if (!firstSteps.done.has(key)) firstSteps.done.set(key, run())
      outputs = await firstSteps.done.get(key)!
    } else outputs = await run()
  }
  return outputs[0]!
}

/** Every real tag in a page. Text is escaped when it is written, so a "<" that opens a tag is a tag. */
const tagsOf = (html: string) => html.match(/<[a-z][^>]*>/gi) ?? []

/** A page a browser will open must hold nothing a browser will run. */
async function expectNoLiveScript(format: string, text: string) {
  if (format === 'html') {
    for (const tag of tagsOf(text)) {
      expect(/^<(?:script|iframe|object|embed|form|base|link|meta http-equiv)/i.test(tag), tag).toBe(false)
      expect(/\son[a-z]+\s*=/i.test(tag), `a handler in ${tag}`).toBe(false)
      expect(/(?:java|vb)script:/i.test(tag), `a link that is code in ${tag}`).toBe(false)
    }
  }
  if (format === 'md') {
    // In Markdown a tag is live unless the "<" is escaped, and a link is live as written. Shown
    // as typed, in a block or a span of code, a tag is letters; whether it is, is for a
    // CommonMark reader to say and not for a pattern, since code that is closed early by a mark
    // of its own is no longer code. So the Markdown is read, and what the reader takes for
    // HTML or for an address is what is checked.
    const [{ unified }, parse, gfm] = await Promise.all([import('unified'), import('remark-parse'), import('remark-gfm')])
    const pending: Array<{ type: string; value?: string; url?: string; children?: unknown[] }> = [unified().use(parse.default).use(gfm.default).parse(text)]
    while (pending.length > 0) {
      const node = pending.pop()!
      if (node.type === 'html') expect(/<(?:script|iframe|object|embed)/i.test(node.value ?? ''), `a live tag: ${(node.value ?? '').slice(0, 80)}`).toBe(false)
      if (node.type === 'link' || node.type === 'image' || node.type === 'definition') expect(/^\s*(?:java|vb)script:/i.test(node.url ?? ''), 'a link that is code').toBe(false)
      pending.push(...((node.children ?? []) as typeof pending))
    }
    expect(/\]\(\s*(?:java|vb)script:/i.test(text), 'a link that is code').toBe(false)
  }
}

describe('code traps, to every format they can become', () => {
  afterEach(expectNoCodeRan)

  const traps = manifest.filter((trap) => trap.group === 'code' && formatById(registry, trap.detect))
  it('there is one for every kind of file Omsett reads', () => {
    const covered = new Set(traps.map((trap) => formatById(registry, trap.detect)!.category))
    const read = new Set(registry.capabilities.flatMap((c) => c.reads).map((id) => formatById(registry, id)!.category))
    expect([...covered].sort()).toEqual([...read].sort())
  })

  for (const trap of traps) {
    const from = formatById(registry, trap.detect)!
    const targets = router.targetsFor([from.id]).filter((target) => target.route)
    for (const { format: to } of targets) {
      it(`${trap.file} → ${to.name}`, async () => {
        const file = new File([await readFile(new URL(`./_traps/${trap.file}`, import.meta.url))], trap.file)
        let output: Awaited<ReturnType<typeof convert>>
        try {
          output = await markdownOf(await convert(file, file.name, from, to), to.id)
        } catch (error) {
          // Refused, in the ordinary way. The check after every test still applies.
          expect(error).toBeInstanceOf(Error)
          return
        }
        // Identified as the app would identify it if it were dropped back in: by its contents,
        // with its name to settle the few plain-text formats that contents alone cannot (one
        // row of JSON Lines is JSON; one column of CSV is a list of words).
        const found = await detect(output.blob, registry.formats, output.name)
        expect(found.kind === 'known' && found.format.id, `the output is really ${to.name}`).toBe(to.id)
        if (to.id === 'html' || to.id === 'md') await expectNoLiveScript(to.id, await output.blob.text())
      }, 60_000)
    }
  }
})
