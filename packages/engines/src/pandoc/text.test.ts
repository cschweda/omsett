import { readdir, readFile } from 'node:fs/promises'
import { formatById, registry } from '@omsett/registry'
import { describe, expect, it } from 'vitest'
import { createNodeEngines } from '../node'
import { GUARDS, guardPage } from './guard'
import { commandsCanBeFollowed } from './latex'
import { LATEX_SIGNS, MAX_TEXT_BYTES, prepareText, TEXT_FORMATS } from './text'

// Writing in marks: reStructuredText, LaTeX, Org, AsciiDoc, wiki text, DocBook, notebooks and
// the rest, read and written by Pandoc by way of a page. Every sample in fixtures/ is the same
// short document, written by hand in its own format's marks; none was written by Pandoc.

const engines = createNodeEngines()
const sample = async (id: string) => {
  const dir = new URL(`../../../../fixtures/${id}/`, import.meta.url)
  const name = (await readdir(dir)).find((file) => file.startsWith('sample.'))!
  return { name, bytes: new Uint8Array(await readFile(new URL(name, dir))) }
}
async function convert(input: Uint8Array | string, name: string, from: string, to: string, options: Record<string, unknown> = {}, engine = 'pandoc') {
  const [output] = await engines[engine]!.convert({ blob: new Blob([input as BlobPart]), name, from: formatById(registry, from)!, to: formatById(registry, to)!, options, signal: new AbortController().signal, onProgress: () => {} })
  return output!
}
// One block to a line on the page; the lines are joined, and a paragraph that is all of a list item or a cell is read as its words.
const flat = (html: string) => html.replace(/\n(?=<)|(?<=>)\n/g, '').replace(/<(li|td|th)><p>([^<]*)<\/p>/g, '<$1>$2')
const read = async (text: string | Uint8Array, id: string, options = {}) => convert(text, `sample.${formatById(registry, id)!.extensions[0]}`, id, 'html', options)

/** Pandoc by itself, as the engine starts it, for asking what it does with no help from Omsett. */
async function rawPandoc() {
  const { createRequire } = await import('node:module')
  const { pathToFileURL } = await import('node:url')
  const { existsSync } = await import('node:fs')
  const { dirname, join } = await import('node:path')
  let dir = dirname(createRequire(import.meta.url).resolve('pandoc-wasm'))
  while (!existsSync(join(dir, 'package.json'))) dir = dirname(dir)
  const core = (await import(pathToFileURL(join(dir, 'src', 'core.js')).href)) as { createPandocInstance: (wasm: Uint8Array) => Promise<{ convert: (options: object, stdin: string, files: object) => Promise<{ stdout: string }> }> }
  return core.createPandocInstance(new Uint8Array(await readFile(join(dir, 'src', 'pandoc.wasm'))))
}

const READ = Object.entries(TEXT_FORMATS).filter(([, spec]) => spec.from).map(([id]) => id)
const WRITTEN = Object.entries(TEXT_FORMATS).filter(([, spec]) => spec.to).map(([id]) => id)

describe('writing in marks, read to a page', () => {
  it('is every format the registry gives to Pandoc, and no other', () => {
    const given = (reads: boolean) => registry.capabilities.filter((c) => c.engine === 'pandoc').flatMap((c) => (reads ? c.reads : c.writes.map((w) => w.format))).filter((id) => id !== 'html' && id !== 'rtf')
    expect(given(true).sort()).toEqual([...READ].sort())
    expect(given(false).sort()).toEqual([...WRITTEN].sort())
  })

  for (const id of READ) {
    it(`${id}: the sample reads to the page it describes`, async () => {
      const { name, bytes } = await sample(id)
      const output = await convert(bytes, name, id, 'html', { language: 'en' })
      const html = flat(await output.blob.text())
      const titled = TEXT_FORMATS[id]!.titled
      // A document with a title of its own has it as the page's one main heading, and its sections beneath.
      if (titled) expect(html).toContain('<title>About Omsett</title></head><body><h1>About Omsett</h1>')
      expect(html.match(/<h1[ >]/g)).toHaveLength(1)
      expect(html).toMatch(titled ? /<h2[^>]*>What it does<\/h2>/ : /<h1[^>]*>What it does<\/h1>/)
      expect(html).toMatch(/<h[23][^>]*>What it converts<\/h[23]>/)
      expect(html).toContain('<strong>Nothing leaves your device.</strong> It is <em>free</em> and open source; see <a href="https://omsett.com">omsett.com</a>.')
      expect(html).toContain('<ul><li>Pictures</li><li>Data<ul><li>JSON and CSV</li><li>Workbooks</li></ul></li><li>Subtitles</li></ul><ol><li>Drop a file</li><li>Pick a format</li></ol>')
      // POD has no tables, and a Tiki table has no row of headings; neither is given what it lacks.
      if (id === 'tikiwiki') expect(html).toContain('<table><tbody><tr><td>Format</td><td>Kind</td></tr><tr><td>PNG</td><td>Picture</td></tr><tr><td>JSON</td><td>Data</td></tr></tbody></table>')
      else if (id !== 'pod') expect(html).toContain('<table><thead><tr><th>Format</th><th>Kind</th></tr></thead><tbody><tr><td>PNG</td><td>Picture</td></tr><tr><td>JSON</td><td>Data</td></tr></tbody></table>')
      expect(html).toContain('<p>Café 字幕, &#x26; &#x3C;not a tag>.</p>')
      // Who wrote it is not carried across, and nor is a comment in the source.
      expect(html).not.toMatch(/SECRET|A comment, which/)
      // Nothing Pandoc made up is left: no names for headings, no classes.
      expect(html).not.toMatch(/<h[1-6] id=|\sclass=/)
      expect(output.note).toBeUndefined()
    })
  }

  it('gives the page the language the document states, and otherwise the one chosen', async () => {
    expect(await (await read((await sample('org')).bytes, 'org', { language: 'fr' })).blob.text()).toContain('<html lang="en-GB">')
    expect(await (await read((await sample('asciidoc')).bytes, 'asciidoc', { language: 'fr' })).blob.text()).toContain('<html lang="en-GB">')
    expect(await (await read((await sample('rst')).bytes, 'rst', { language: 'fr' })).blob.text()).toContain('<html lang="fr">')
    expect(await (await read((await sample('rst')).bytes, 'rst', { language: '"><script>' })).blob.text()).toContain('<html lang="en">')
  })

  it('reads a notebook as its text, its code and what the code printed, and runs none of it', async () => {
    const html = flat(await (await read((await sample('ipynb')).bytes, 'ipynb')).blob.text())
    expect(html).toContain('<pre><code>print("converted in the tab")</code></pre>')
    expect(html).toContain('<pre><code>converted in the tab</code></pre>')
    const hostile = JSON.stringify({ cells: [{ cell_type: 'markdown', metadata: {}, source: ['# T\n', '<script>globalThis.__omsett_canary = 1</script> [l](javascript:x)'] }, { cell_type: 'code', execution_count: 1, metadata: {}, source: ['x'], outputs: [{ output_type: 'display_data', metadata: {}, data: { 'text/html': ['<script>globalThis.__omsett_canary = 1</script><b>shown</b>'], 'application/javascript': ['globalThis.__omsett_canary = 1'], 'image/png': 'bm90IGEgcGljdHVyZQ==' } }] }], metadata: {}, nbformat: 4, nbformat_minor: 5 })
    const cleaned = await (await read(hostile, 'ipynb')).blob.text()
    expect(cleaned).not.toMatch(/<script|javascript:|<img/)
    expect((globalThis as { __omsett_canary?: unknown }).__omsett_canary).toBeUndefined()
  })

  it('opens no other file, and says so where a document asks for one', async () => {
    const asked = await read('Title\n=====\n\nBefore.\n\n.. include:: /etc/passwd\n\nAfter.\n', 'rst')
    const html = await asked.blob.text()
    expect(html).toContain('Before.')
    expect(html).toContain('After.')
    expect(html).not.toMatch(/root:|passwd/)
    expect(asked.note).toMatch(/^This document asks for (?:another file|\d+ other files) to be put into it, which Omsett was not given\./)
    // LaTeX names the packages that set its pages. Those are not parts of the document, and are not counted.
    const paper = await read('\\documentclass{article}\\usepackage{hyperref}\\begin{document}Before. \\input{chapter-two} After.\\end{document}', 'latex')
    expect(paper.note).toMatch(/^This document asks for another file/)
    expect((await read((await sample('latex')).bytes, 'latex')).note).toBeUndefined()
    // A table kept in another file stops Pandoc where an included file does not; either way it is said.
    await expect(read('Title\n=====\n\n.. csv-table::\n   :file: /etc/passwd\n', 'rst')).rejects.toThrow(/^This reStructuredText document is made of several files/)
    await expect(read('= T\n\ninclude::other.adoc[]\n', 'asciidoc')).rejects.toThrow('This AsciiDoc document is made of several files (it includes others), and only this one was given. Omsett cannot put them together')
    const org = await read('* Head\n#+INCLUDE: "secret.org"\nAfter.\n', 'org')
    expect(await org.blob.text()).toContain('After.')
  })

  it('follows the commands a LaTeX document defines for itself, so their words are kept', async () => {
    const output = await read('\\documentclass{article}\\newcommand{\\product}{Omsett}\\newcommand{\\loud}[1]{\\textbf{#1}}\\newcommand{\\pair}[2][left]{#1 and #2}\\def\\twice#1{#1 #1}\\newenvironment{aside}{\\begin{quote}}{\\end{quote}}\\let\\name\\product\\begin{document}Called \\product, \\loud{kept}, \\pair{right}, \\twice{again}, \\name.\\begin{aside}Set apart.\\end{aside}\\end{document}', 'latex')
    const html = flat(await output.blob.text())
    expect(html).toContain('<p>Called Omsett, <strong>kept</strong>, left and right, again again, Omsett.</p>')
    expect(html).toContain('<blockquote><p>Set apart.</p></blockquote>')
    expect(output.note).toBeUndefined()
  })

  it('works out whether a document’s commands end before following any, and reads it without them where they do not', async () => {
    const document = (preamble: string, body: string) => `\\documentclass{article}\n${preamble}\n\\begin{document}\nBefore. ${body} After.\n\\end{document}\n`
    const endless = [
      document('\\newcommand{\\again}{x\\again}', '\\again'),
      document('\\def\\more{\\more\\more}', '\\more'),
      document('\\newcommand{\\ping}{a\\pong}\\newcommand{\\pong}{b\\ping}', '\\ping'),
      document('\\newcommand{\\a}{\\b}\\newcommand{\\b}{x}\\renewcommand{\\b}{\\a}', '\\a'),
      document('\\newenvironment{round}{\\begin{round}}{\\end{round}}', '\\begin{round}x\\end{round}'),
      // A million million letters from four hundred.
      document('\\newcommand{\\twice}[1]{#1#1}', '\\twice{'.repeat(40) + 'x' + '}'.repeat(40)),
      document('\\def\\grow{x}' + '\\edef\\grow{\\grow\\grow}'.repeat(40), '\\grow'),
      document(Array.from({ length: 40 }, (_, n) => `\\newcommand{\\l${'i'.repeat(n + 1)}}{\\l${'i'.repeat(n)}\\l${'i'.repeat(n)}}`).join('').replace('{\\l\\l}', '{xx}'), `\\l${'i'.repeat(40)}`),
      // Ways of defining that are not modelled are not followed either.
      document('\\def\\a{\\csname a\\endcsname}', '\\a'),
      document('\\newcommand{\\setup}{\\def\\x{\\x}}', '\\setup\\x'),
      document('\\def\\until#1.{#1}', '\\until x.'),
    ]
    for (const text of endless) {
      expect(commandsCanBeFollowed(text), text.slice(0, 120)).toBe(false)
      const started = Date.now()
      const output = await read(text, 'latex')
      const html = await output.blob.text()
      expect(html).toContain('Before.')
      expect(html).toContain('After.')
      expect(output.note).toContain('defines commands of its own in a way Omsett does not follow')
      expect(Date.now() - started).toBeLessThan(5000)
    }
    // And what does end is followed: a command used often, one with no definitions at all, one that is only named in a comment.
    expect(commandsCanBeFollowed(document('\\newcommand{\\twice}[1]{#1#1}', '\\twice{x} '.repeat(500)))).toBe(true)
    expect(commandsCanBeFollowed(document('', 'plain'))).toBe(true)
    expect(commandsCanBeFollowed(document('% \\def\\a{\\a}', 'plain'))).toBe(true)
    expect(commandsCanBeFollowed(document('\\let\\old\\section\\renewcommand{\\section}[1]{\\old{#1}}', '\\section{One}'))).toBe(true)
  })

  it('reads LaTeX’s names for signs that Pandoc reads as nothing', async () => {
    const names = Object.keys(LATEX_SIGNS)
    const html = await (await read(`\\documentclass{article}\\begin{document}${names.map((name) => `\\${name}{}`).join(' x ')}\n\n\\begin{verbatim}\n\\textbar stays\n\\end{verbatim}\n\\end{document}`, 'latex')).blob.text()
    const words = html.replace(/<[^>]*>/g, '').replaceAll('&#x3C;', '<').replaceAll('&#x26;', '&')
    for (const name of names) expect(words, name).toContain(name === 'textasciigrave' ? '`' : name === 'textunderscore' ? '_' : name === 'textbraceleft' ? '{' : name === 'textbraceright' ? '}' : LATEX_SIGNS[name]!)
    expect(words).toContain('\\textbar stays')
    // Pandoc itself still drops each one. When it learns a name, that name can leave the list.
    const pandoc = await rawPandoc()
    for (const name of names) {
      const alone = await pandoc.convert({ from: 'latex', to: 'plain', sandbox: true }, `a\\${name}{}b`, {})
      expect(alone.stdout.trim(), `Pandoc now reads \\${name}`).toBe('ab')
    }
  })

  it('reads notes, labels, boxes to tick, links to pages that are not here, and a list of sources', async () => {
    const page = async (text: string, id: string) => flat(await (await read(text, id)).blob.text())
    // A note becomes a note, in the form every writer after this knows.
    expect(await page('A claim. [1]_\n\n.. [1] Its source.\n', 'rst')).toMatch(/<sup><a href="#fn-1" id="fnref-1"[^>]*>1<\/a><\/sup>[\s\S]*<section[^>]*data-footnotes[^>]*>[\s\S]*<li id="fn-1">/)
    // "Note" over a part set apart, where the document labels it and where it does not.
    expect(await page('.. warning::\n\n   Hot.\n', 'rst')).toContain('<p><strong>Warning</strong></p><p>Hot.</p>')
    expect(await page('<article xmlns="http://docbook.org/ns/docbook"><title>T</title><caution><para>Hot.</para></caution></article>', 'docbook')).toContain('<p><strong>Caution</strong></p><p>Hot.</p>')
    // Boxes to tick.
    expect(await page('- [x] Done\n- [ ] Not\n', 'djot')).toMatch(/<input[^>]*checked[^>]*>\s*Done[\s\S]*<input(?![^>]*checked)[^>]*>\s*Not/)
    expect(await page('- [X] Done\n- [ ] Not\n', 'vimwiki')).toMatch(/<input[^>]*checked[^>]*>\s*Done[\s\S]*<input(?![^>]*checked)[^>]*>\s*Not/)
    // A page of the wiki is not here; another site is.
    const wiki = await page('See [[Another page]] and [https://example.org there].\n', 'mediawiki')
    expect(wiki).toContain('See Another page and <a href="https://example.org">there</a>.')
    expect(await page('See [[Another page]] and [[https://example.org|there]].\n', 'creole')).toContain('See Another page and <a href="https://example.org">there</a>.')
    // A reference to a place or a source the document does not have keeps its name and links nowhere.
    expect(await page('\\documentclass{article}\\begin{document}See \\ref{gone} and \\cite{knuth}.\\end{document}', 'latex')).toContain('<p>See [gone] and [knuth].</p>')
    // Struck out is struck out.
    expect(await page('A {-struck-} word.\n', 'djot')).toContain('<del>struck</del>')
    // An address named at the top of an AsciiDoc file and used for a link.
    expect(await page('= T\n:site: https://example.org\n\nVisit {site}[the site] and {site}.\n', 'asciidoc')).toContain('<a href="https://example.org">the site</a>')
    // The sources at the back of an article.
    const article = await page('<article><front><article-meta><title-group><article-title>T</article-title></title-group></article-meta></front><body><p>Words.</p></body><back><ref-list><title>Sources &amp; more</title><ref id="r1"><label>1</label><mixed-citation>Knuth, D. <italic>The TeXbook</italic>. 1984. &lt;b&gt;</mixed-citation></ref></ref-list></back></article>', 'jats')
    expect(article).toContain('<h2>Sources &#x26; more</h2><ol><li>Knuth, D. The TeXbook . 1984. &#x3C;b></li></ol>')
    // A note nothing points to is counted, since Pandoc leaves it out.
    expect((await read('Words.\n\nfn1. Left out.\n', 'textile')).note).toContain('A note at the foot of this document has nothing in the text pointing to it')
  })

  it('cleans what a document carries as it cleans any page', async () => {
    const html = await (await read('Title\n=====\n\n.. raw:: html\n\n   <script>globalThis.__omsett_canary = 1</script><p onclick="x()">kept words</p>\n\n`a link <javascript:alert(1)>`_ and |pic|\n\n.. |pic| image:: http://canary.invalid/x.png\n', 'rst')).blob.text()
    expect(html).toContain('kept words')
    expect(html).not.toMatch(/<script|onclick|javascript:/)
    expect((globalThis as { __omsett_canary?: unknown }).__omsett_canary).toBeUndefined()
  })

  it('refuses what is nested deeper than a document is, each format by the way it nests', () => {
    const bytes = (text: string) => new TextEncoder().encode(text)
    const deep = 'This file is nested too deeply to convert'
    const lists = (step: string, levels: number) => Array.from({ length: levels }, (_, i) => `${step.repeat(i)}- x\n`).join('\n')
    expect(() => prepareText('rst', 'reStructuredText', bytes(lists('  ', 200)))).toThrow(deep)
    expect(() => prepareText('org', 'Org', bytes(lists(' ', 400)))).toThrow(deep)
    expect(prepareText('rst', 'reStructuredText', bytes(lists('  ', 12)))).toContain('- x')
    expect(() => prepareText('twiki', 'TWiki', bytes(Array.from({ length: 12 }, (_, i) => `${'   '.repeat(i + 1)}* x`).join('\n')))).toThrow(deep)
    expect(prepareText('twiki', 'TWiki', bytes(Array.from({ length: 6 }, (_, i) => `${'   '.repeat(i + 1)}* x`).join('\n')))).toContain('* x')
    expect(() => prepareText('mediawiki', 'MediaWiki', bytes(`${'{|\n|\n'.repeat(12)}x\n${'|}\n'.repeat(12)}`))).toThrow(deep)
    expect(prepareText('mediawiki', 'MediaWiki', bytes('{|\n|\n{|\n| x\n|}\n|}\n'))).toContain('| x')
    expect(() => prepareText('t2t', 'txt2tags', bytes(Array.from({ length: 12 }, (_, i) => `${'\t'.repeat(i + 1)}x`).join('\n')))).toThrow(deep)
    expect(() => prepareText('mediawiki', 'MediaWiki', bytes(`${'*'.repeat(500)} x\n`))).toThrow(deep)
    expect(() => prepareText('docbook', 'DocBook', bytes(`<article>${'<section><title>t</title>'.repeat(100)}<para>x</para>${'</section>'.repeat(100)}</article>`))).toThrow(deep)
    expect(() => prepareText('opml', 'OPML', bytes(`<opml><body>${'<outline text="t">'.repeat(100)}${'</outline>'.repeat(100)}</body></opml>`))).toThrow(deep)
    expect(() => prepareText('latex', 'LaTeX', bytes(`\\begin{document}${'\\begin{itemize}\\item x'.repeat(100)}${'\\end{itemize}'.repeat(100)}\\end{document}`))).toThrow(deep)
    expect(() => prepareText('latex', 'LaTeX', bytes(`\\begin{document}${'\\emph{'.repeat(1000)}x${'}'.repeat(1000)}\\end{document}`))).toThrow(deep)
  })

  it('refuses shorthand an XML file declares for itself, a file that is not text, one too long, and a notebook that is not one', () => {
    const bytes = (text: string) => new TextEncoder().encode(text)
    expect(() => prepareText('docbook', 'DocBook', bytes('<!DOCTYPE article [<!ENTITY a "aaaa"><!ENTITY b "&a;&a;">]><article><para>&b;</para></article>'))).toThrow('This DocBook file declares shorthand of its own (<!ENTITY), which Omsett does not read')
    expect(() => prepareText('jats', 'JATS', bytes('<!DOCTYPE article [<!ENTITY x SYSTEM "file:///etc/passwd">]><article><body><p>&x;</p></body></article>'))).toThrow(/declares shorthand/)
    expect(() => prepareText('rst', 'reStructuredText', new Uint8Array([0xFF, 0xFE, 0x41, 0x00]))).toThrow(/not text in UTF-8/)
    expect(() => prepareText('rst', 'reStructuredText', bytes('words\u0000more'))).toThrow('This file is not a reStructuredText document: it holds bytes that are not text')
    expect(() => prepareText('org', 'Org', new Uint8Array(MAX_TEXT_BYTES + 1).fill(0x61))).toThrow('This document is too long to convert in a browser: Omsett reads up to a megabyte of this kind of text')
    expect(() => prepareText('rst', 'reStructuredText', bytes('  \n\n'))).toThrow('This file has no text in it to convert')
    const not = 'This file is not a valid Jupyter notebook'
    for (const wrong of ['{', '[]', '"x"', '{"cells": 3, "nbformat": 4}', '{"cells": [1], "nbformat": 4}', '{"cells": []}']) expect(() => prepareText('ipynb', 'Jupyter notebook', bytes(wrong)), wrong).toThrow(not)
    expect(() => prepareText('ipynb', 'Jupyter notebook', bytes('{"worksheets": [], "nbformat": 3}'))).toThrow(/older form of the format/)
  })
})

describe('a page, written in marks', () => {
  const page = async () => (await convert((await sample('docx')).bytes, 'sample.docx', 'docx', 'html', {}, 'markup')).blob.text()

  for (const id of WRITTEN) {
    it(`${id}: is written so that it reads back as the same page`, async () => {
      const written = await convert(await page(), 'sample.html', 'html', id)
      expect(written.name).toBe(`sample.${formatById(registry, id)!.extensions[0]}`)
      const text = await written.blob.text()
      expect(text).not.toMatch(/data:image|<script/)
      // The picture cannot be held, and the result says so.
      expect(written.note).toBe(`A picture was left out: ${formatById(registry, id)!.name} is text, and holds a picture only as its description.`)
      const back = flat(await (await read(text, id)).blob.text())
      expect(back).toMatch(/<h[12]>What it does<\/h[12]>/)
      expect(back).toMatch(/<h[23]>What it converts<\/h[23]>/)
      expect(back).toContain('<strong>Nothing leaves your device.</strong>')
      expect(back).toContain('<a href="https://omsett.com">omsett.com</a>')
      // An outline keeps the text under a heading as a note, in Markdown; the rest keep real lists and a real table.
      expect(back).toContain('<ul><li>Pictures</li><li>Data<ul><li>JSON and CSV</li><li>Workbooks</li></ul></li><li>Subtitles</li></ul>')
      expect(back).toMatch(/<ol[^>]*><li>Drop a file<\/li><li>Pick a format<\/li><\/ol>/)
      expect(back).toContain('<thead><tr><th>Format</th><th>Kind</th></tr></thead>')
      expect(back).toContain('Workbook, café 字幕')
      expect(back).toContain('The Omsett mark: a word in white with a blue square')
    })
  }

  it('makes a title of the one main heading of a page, where the format has a title, and says nothing twice', async () => {
    const one = '<!doctype html><html lang="en"><head><title>Report</title></head><body><h1>Report</h1><p>Words.</p><h2>Part one</h2><p>More.</p></body></html>'
    const rst = await (await convert(one, 'report.html', 'html', 'rst')).blob.text()
    expect(rst.match(/Report/g)).toHaveLength(1)
    expect(rst).toMatch(/^======\nReport\n======\n/)
    expect(rst).toContain('Part one\n========')
    // Wiki text has no title apart from its headings, so the heading stays a heading.
    const wiki = await (await convert(one, 'report.html', 'html', 'mediawiki')).blob.text()
    expect(wiki).toBe('= Report =\n\nWords.\n\n== Part one ==\n\nMore.\n')
  })

  it('writes nothing that could run, whatever the page held', async () => {
    const hostile = '<html><body><h1 onclick="x()">T</h1><script>globalThis.__omsett_canary = 1</script><p><a href="javascript:alert(1)">link</a> <img src="http://canary.invalid/x.png" onerror="x()" alt="pic"></p><iframe src="http://canary.invalid/"></iframe></body></html>'
    for (const id of WRITTEN) {
      const text = await (await convert(hostile, 'x.html', 'html', id)).blob.text()
      expect(text, id).not.toMatch(/javascript:|canary\.invalid|onclick|onerror|<script|<iframe/)
    }
  })

  it('guards letters a format would read as marks, and leaves what is shown as typed alone', () => {
    const text = (value: string) => ({ type: 'text', value })
    const element = (tagName: string, ...children: object[]) => ({ type: 'element', tagName, children })
    const guarded = (format: string, ...children: object[]) => {
      const tree = { type: 'root', children }
      const restore = guardPage(tree as never, GUARDS[format])
      const words = (node: { value?: string; children?: object[] }): string => node.value ?? (node.children ?? []).map((child) => words(child as never)).join('')
      return restore(words(tree as never))
    }
    // First on its line, and not first.
    expect(guarded('rst', element('p', text('- not a list - at all')))).toBe('\\- not a list - at all')
    expect(guarded('rst', element('p', text('1. not a list')), element('p', text('.. not a comment')))).toBe('1\\. not a list\\.. not a comment'.replace('1\\.', '\\1.'))
    expect(guarded('djot', element('li', text('2) not a list')))).toBe('2\\) not a list')
    expect(guarded('mediawiki', element('p', text('= not a heading = and [[not a link]]')))).toBe('<nowiki>=</nowiki> not a heading = and <nowiki>[[</nowiki>not a link<nowiki>]]</nowiki>')
    // Bold words at the start of a paragraph do not make what follows them first.
    expect(guarded('rst', element('p', element('strong', text('Bold')), text(' - then a dash')))).toBe('Bold - then a dash')
    // Shown as typed: never guarded in a block; in a sentence, only where the format needs it.
    expect(guarded('mediawiki', element('pre', element('code', text('[[typed]]'))))).toBe('[[typed]]')
    expect(guarded('asciidoc', element('p', element('code', text('a*b'))))).toBe('a&#42;b')
    expect(guarded('asciidoc', element('pre', element('code', text('a*b'))))).toBe('a*b')
    // A letter from the range the stand-ins are taken from stands for itself.
    expect(guarded('rst', element('p', text('abc')))).toBe('abc')
    // A format with nothing to guard is written as it is.
    expect(guarded('docbook', element('p', text('- [[x]] *y*')))).toBe('- [[x]] *y*')
  })

  it('refuses a page with no words in it', async () => {
    await expect(convert('<html><body><p> </p></body></html>', 'x.html', 'html', 'rst')).rejects.toThrow('This file has no text in it to convert')
  })
})
