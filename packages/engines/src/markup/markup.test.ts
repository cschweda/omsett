import { readFile } from 'node:fs/promises'
import { formatById, registry } from '@omsett/registry'
import { describe, expect, it } from 'vitest'
import { Refusal } from '../util'
import { createMarkupEngine } from './index'

async function convert(text: string, from: string, to: string, name = `page.${from}`, options: Record<string, unknown> = {}) {
  const [output] = await createMarkupEngine().convert({
    blob: new Blob([text]),
    name,
    from: formatById(registry, from)!,
    to: formatById(registry, to)!,
    options,
    signal: new AbortController().signal,
    onProgress: () => {},
  })
  return output!.blob.text()
}
const body = (html: string) => html.slice(html.indexOf('<body>') + 7, html.indexOf('</body>')).trim()

describe('Markdown to HTML', () => {
  it('writes a whole page, titled by its first heading', async () => {
    const html = await convert('# Hello & 1 < 2\n\nWords.\n', 'md', 'html')
    expect(html.startsWith('<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">')).toBe(true)
    expect(html).toContain('<title>Hello &amp; 1 &lt; 2</title>')
    expect(body(html)).toBe('<h1>Hello &#x26; 1 &#x3C; 2</h1>\n<p>Words.</p>')
  })

  it('titles a page with no heading by its file name', async () => {
    expect(await convert('Just words.\n', 'md', 'html', 'My notes.md')).toContain('<title>My notes</title>')
  })

  it('keeps tables, task lists, strikethrough and footnotes that link both ways', async () => {
    const html = body(await convert('| a | b |\n|---|---|\n| 1 | 2 |\n\n- [x] done\n\n~~no~~ yes[^1]\n\n[^1]: note\n', 'md', 'html'))
    expect(html).toContain('<th>a</th>')
    expect(html).toContain('<input type="checkbox" checked disabled>')
    expect(html).toContain('<del>no</del>')
    const target = /href="#([^"]+)"/.exec(html)![1]!
    expect(html).toContain(`id="${target}"`)
  })

  it('keeps what a picture is described as', async () => {
    expect(body(await convert('![A red kite](kite.png)\n', 'md', 'html'))).toBe('<p><img src="kite.png" alt="A red kite"></p>')
  })

  it('keeps harmless HTML written inside Markdown, and nothing that could run', async () => {
    const html = body(
      await convert(
        '<details><summary>More</summary>Kept</details>\n\n<script>alert(1)</script>\n\n<b onclick="x()">bold</b> [x](javascript:alert(2)) <iframe src="//e.example"></iframe>\n\n<style>p{display:none}</style>\n',
        'md',
        'html',
      ),
    )
    expect(html).toContain('<details><summary>More</summary>Kept</details>')
    expect(html).toContain('<b>bold</b>')
    for (const gone of ['script', 'alert', 'onclick', 'javascript:', 'iframe', 'style', 'display']) {
      expect(html.includes(gone), gone).toBe(false)
    }
  })
})

describe('the language of a page', () => {
  it('is English unless told otherwise', async () => {
    expect(await convert('Words.\n', 'md', 'html')).toContain('<html lang="en">')
  })

  it('is what the person converting chose', async () => {
    expect(await convert('Mots.\n', 'md', 'html', 'page.md', { language: 'fr' })).toContain('<html lang="fr">')
    expect(await convert('x\n', 'md', 'html', 'page.md', { language: 'zh-Hant' })).toContain('<html lang="zh-Hant">')
  })

  it('says so when the language is written from right to left', async () => {
    expect(await convert('x\n', 'md', 'html', 'page.md', { language: 'ar' })).toContain('<html lang="ar" dir="rtl">')
    expect(await convert('x\n', 'md', 'html', 'page.md', { language: 'he-IL' })).toContain('<html lang="he-IL" dir="rtl">')
  })

  it('falls back to English for anything that is not a language tag', async () => {
    for (const language of ['"><script>alert(1)</script>', 'en" onload="x', '', 'english please', 42, null]) {
      const html = await convert('x\n', 'md', 'html', 'page.md', { language })
      expect(html).toContain('<html lang="en">')
      expect(html.includes('alert')).toBe(false)
    }
  })
})

describe('HTML to Markdown', () => {
  it('keeps the content and leaves out the head, scripts and styles, text and all', async () => {
    const md = await convert(
      '<!doctype html><html><head><title>T</title><style>p{color:red}</style><script>track()</script></head><body><h1>Title</h1><p>Hello <em>there</em> and <strong>you</strong>.</p><script>more()</script></body></html>',
      'html',
      'md',
    )
    expect(md).toBe('# Title\n\nHello *there* and **you**.\n')
  })

  it('writes lists, tables, code and pictures as Markdown', async () => {
    const md = await convert(
      '<ul><li>one</li><li>two</li></ul><table><thead><tr><th>a</th><th>b</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table><pre><code class="language-js">let a = 1 &lt; 2\n</code></pre><p><img src="kite.png" alt="A red kite"></p>',
      'html',
      'md',
    )
    expect(md).toContain('- one\n- two')
    expect(md).toContain('| a | b |\n| - | - |\n| 1 | 2 |')
    expect(md).toContain('```js\nlet a = 1 < 2\n```')
    expect(md).toContain('![A red kite](kite.png)')
  })

  it('drops links that are code and keeps their words', async () => {
    const md = await convert('<p><a href="javascript:alert(1)">click</a> <a href="https://omsett.com" onclick="x()">site</a></p>', 'html', 'md')
    expect(md.includes('javascript')).toBe(false)
    expect(md).toContain('[site](https://omsett.com)')
    expect(md).toContain('click')
  })

  it('refuses a page with no text in it', async () => {
    const failure = await convert('<!doctype html><html><head><script>x()</script></head><body></body></html>', 'html', 'md').then(
      () => null,
      (error: unknown) => error,
    )
    expect(failure).toBeInstanceOf(Refusal)
    expect((failure as Error).message).toBe('This file has no text in it to convert')
  })

  it('comes back from HTML as the Markdown it started as', async () => {
    const start = '# Title\n\nA paragraph with *emphasis*, **weight**, `code` and a [link](https://omsett.com).\n\n- one\n- two\n\n> quoted\n'
    expect(await convert(await convert(start, 'md', 'html'), 'html', 'md')).toBe(start)
  })

  it('writes text that looks like Markdown so that it stays text', async () => {
    const md = await convert('<p>[x](javascript:alert(1)) *not emphasis* # not a heading</p>', 'html', 'md')
    expect(md).toContain('\\[x]')
    expect(md).toContain('\\*not emphasis\\*')
    // Read back, it is still one paragraph of plain words, with no link in it.
    const back = await convert(md, 'md', 'html')
    expect(back.includes('<a')).toBe(false)
    expect(back.includes('<em>')).toBe(false)
  })
})

describe('nesting', () => {
  it('refuses Markdown lists nested for their own sake, at once', async () => {
    const lists = Array.from({ length: 1000 }, (_, i) => `${' '.repeat(2 * i)}- level`).join('\n')
    const started = performance.now()
    await expect(convert(lists, 'md', 'html')).rejects.toThrow('This file is nested too deeply to convert')
    expect(performance.now() - started).toBeLessThan(2000)
  })

  it('still converts a list nested as deep as anyone writes one, and a wide block of code', async () => {
    const lists = Array.from({ length: 12 }, (_, i) => `${' '.repeat(2 * i)}- level ${i}`).join('\n')
    expect(await convert(lists, 'md', 'html')).toContain('level 11')
    const art = `\`\`\`\n${`${' '.repeat(300)}*\n`.repeat(20)}\`\`\`\n`
    expect(await convert(art, 'md', 'html')).toContain('<pre><code>')
  })

  it('refuses a page nested thousands of tags deep', async () => {
    const page = `${'<div>'.repeat(10_000)}deep${'</div>'.repeat(10_000)}`
    await expect(convert(page, 'html', 'md')).rejects.toThrow('This file is nested too deeply to convert')
  })

  it('refuses nesting past the limit even where there is room to read it', async () => {
    // 300 deep is well within what any reader can hold, and past what Omsett allows.
    await expect(convert(`${'>'.repeat(300)} deep`, 'md', 'html')).rejects.toThrow('This file is nested too deeply to convert')
    await expect(convert(`${'<div>'.repeat(300)}deep${'</div>'.repeat(300)}`, 'html', 'md')).rejects.toThrow('nested too deeply')
    expect(await convert(`${'>'.repeat(40)} deep`, 'md', 'html')).toContain('deep')
    expect(await convert(`${'<div>'.repeat(100)}deep${'</div>'.repeat(100)}`, 'html', 'md')).toBe('deep\n')
  })
})

describe('values that look like tags', () => {
  it('writes a "<" or ">" inside a quoted value as a reference, and touches nothing else', async () => {
    const { quietValues } = await import('./index')
    expect(quietValues('<p><img alt="a <script>x</script> b" src="a.png"> 1 &#x3C; 2 <a href="#x">y</a></p>')).toBe('<p><img alt="a &#x3C;script&#x3E;x&#x3C;/script&#x3E; b" src="a.png"> 1 &#x3C; 2 <a href="#x">y</a></p>')
    const plain = '<h1 id="a">One</h1>\n<p>Two <em>three</em></p>'
    expect(quietValues(plain)).toBe(plain)
  })
})

describe('Pictures in Markdown', () => {
  const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNgYLjqAwAB+wEiuTiEZwAAAABJRU5ErkJggg=='
  const PAGE = `<h1>Report</h1><p><img src="data:image/png;base64,${PNG}" alt="A chart"></p><p><img src="data:image/png;base64,${PNG}" alt="The chart again"></p>` +
    '<p><img src="data:image/jpeg;base64,iVBORw0KGgo=" alt="Not what it says"></p><p><img src="https://elsewhere.example/far.png" alt="Far away"></p>'
  async function outputs(options: Record<string, unknown>) {
    return createMarkupEngine().convert({
      blob: new Blob([PAGE]), name: 'report.html', from: formatById(registry, 'html')!, to: formatById(registry, 'md')!,
      options, signal: new AbortController().signal, onProgress: () => {},
    })
  }

  it('puts the pictures in a folder beside the Markdown, in one ZIP, and links to them', async () => {
    const [output, more] = await outputs({ pictures: 'apart' })
    expect(more).toBeUndefined()
    expect(output!.name).toBe('report.zip')
    expect(output!.format).toBe('zip')
    expect(output!.note).toMatch(/images/)
    const { readZip } = await import('../archive/zip')
    const entries = await readZip(new Uint8Array(await output!.blob.arrayBuffer()))
    expect(entries.map((entry) => entry.name).sort()).toEqual(['images/picture-1.png', 'report.md'])
    const md = new TextDecoder().decode(entries.find((entry) => entry.name === 'report.md')!.data)
    // The same picture twice is one file; a picture whose bytes are not what it says is not carried.
    expect(md).toContain('![A chart](images/picture-1.png)')
    expect(md).toContain('![The chart again](images/picture-1.png)')
    expect(md).toContain('![Far away](https://elsewhere.example/far.png)')
    expect(md.includes('data:')).toBe(false)
    expect(md).toContain('Not what it says')
    expect(Buffer.from(entries.find((entry) => entry.name === 'images/picture-1.png')!.data).toString('base64')).toBe(PNG)
  })

  it('writes plain Markdown when there are no pictures to put apart', async () => {
    const [output] = await createMarkupEngine().convert({
      blob: new Blob(['<p>Words only. <img src="https://elsewhere.example/far.png" alt="Far"></p>']), name: 'words.html',
      from: formatById(registry, 'html')!, to: formatById(registry, 'md')!, options: { pictures: 'apart' }, signal: new AbortController().signal, onProgress: () => {},
    })
    expect(output!.name).toBe('words.md')
    expect(output!.format).toBe('md')
  })

  it('keeps the pictures inside the Markdown, or writes only their descriptions, when asked', async () => {
    const [inside] = await outputs({ pictures: 'inside' })
    expect(await inside!.blob.text()).toContain(`![A chart](data:image/png;base64,${PNG})`)
    const [described] = await outputs({ pictures: 'descriptions' })
    const md = await described!.blob.text()
    expect(described!.name).toBe('report.md')
    expect(md).toContain('\\[Picture: A chart]')
    expect(md.includes('data:')).toBe(false)
  })
})

// Markdown goes on to be edited, in whatever editor the person uses: it must read back, in any
// CommonMark reader with GitHub's tables and footnotes, as the page it was written from.
describe('Markdown that reads back as what it was written from', () => {
  async function counted(markdown: string) {
    const [{ unified }, parse, gfm] = await Promise.all([import('unified'), import('remark-parse'), import('remark-gfm')])
    const tree = unified().use(parse.default).use(gfm.default).parse(markdown)
    const counts = { heading: 0, listItem: 0, table: 0, footnoteDefinition: 0 }
    const pending: Array<{ type: string; children?: unknown[] }> = [tree]
    while (pending.length > 0) {
      const node = pending.pop()!
      if (node.type in counts) counts[node.type as keyof typeof counts]++
      pending.push(...((node.children ?? []) as typeof pending))
    }
    return counts
  }
  const pageCounts = (html: string) => ({
    heading: (html.match(/<h[1-6][\s>]/g) ?? []).length - (html.match(/id="footnote-label"/g) ?? []).length,
    items: (html.match(/<li[\s>]/g) ?? []).length,
    table: (html.match(/<table[\s>]/g) ?? []).length,
  })

  for (const sample of ['docx/sample.docx', 'odt/sample.odt', 'odt/from-macos.odt', 'doc/sample.doc', 'pptx/sample.pptx', 'odp/sample.odp', 'html/sample.html']) {
    it(`from ${sample}`, async () => {
      const from = sample.split('/')[0]!
      const bytes = await readFile(new URL(`../../../../fixtures/${sample}`, import.meta.url))
      const html = from === 'html' ? new TextDecoder().decode(bytes) : await convertBytes(bytes, from, 'html')
      const markdown = await convert(html, 'html', 'md', 'page.html', { pictures: 'descriptions' })
      const page = pageCounts(body(html) || html)
      const read = await counted(markdown)
      expect(read.heading, 'headings').toBe(page.heading)
      expect(read.listItem + read.footnoteDefinition, 'list items and notes').toBe(page.items)
      expect(read.table, 'tables').toBe(page.table)
      // Nothing written as an escape where a person would type a character.
      expect(markdown).not.toMatch(/&#x20;|&#32;/)
    })
  }

  it('a heading with a line break in it, and spaces inside bold and slanted words', async () => {
    const markdown = await convert('<h2>2. <em>Content </em>  <br>The paragraph under it.</h2><p><strong>Use this: </strong><em> here</em>.</p>', 'html', 'md')
    expect(markdown).toBe('## 2. *Content*\n\nThe paragraph under it.\n\n**Use this:** *here*.\n')
    expect(await counted(markdown)).toMatchObject({ heading: 1 })
  })
})

async function convertBytes(bytes: Uint8Array, from: string, to: string) {
  const [output] = await createMarkupEngine().convert({
    blob: new Blob([bytes as BlobPart]),
    name: `sample.${from}`,
    from: formatById(registry, from)!,
    to: formatById(registry, to)!,
    options: {},
    signal: new AbortController().signal,
    onProgress: () => {},
  })
  return output!.blob.text()
}
