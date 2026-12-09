import { readFile } from 'node:fs/promises'
import { formatById, registry } from '@omsett/registry'
import { describe, expect, it } from 'vitest'
import { readZip, writeZip } from '../archive/zip'
import { Refusal } from '../util'
import { createMarkupEngine } from './index'

const fixture = async (path: string) => new Uint8Array(await readFile(new URL(`../../../../fixtures/${path}`, import.meta.url)))
async function convert(input: Uint8Array | string, from: string, to: string, name = `sample.${from}`) {
  const [output] = await createMarkupEngine().convert({
    blob: new Blob([input as BlobPart]),
    name,
    from: formatById(registry, from)!,
    to: formatById(registry, to)!,
    options: {},
    signal: new AbortController().signal,
    onProgress: () => {},
  })
  return new Uint8Array(await output!.blob.arrayBuffer())
}
const text = (bytes: Uint8Array) => new TextDecoder().decode(bytes)
const refusal = (work: Promise<unknown>) =>
  work.then(
    () => null,
    (error: unknown) => (error instanceof Refusal ? error.message : `not a Refusal: ${String(error)}`),
  )
/** The parts of a document Omsett wrote, by name. */
async function partsOf(docx: Uint8Array) {
  return Object.fromEntries((await readZip(docx)).map((entry) => [entry.name, text(entry.data)]))
}
/** The sample document with one part replaced, removed or added. */
async function altered(change: Record<string, string | null>): Promise<Uint8Array> {
  const entries = (await readZip(await fixture('docx/sample.docx'))).filter((entry) => change[entry.name] !== null)
  for (const entry of entries) if (typeof change[entry.name] === 'string') entry.data = new TextEncoder().encode(change[entry.name]!)
  for (const [name, body] of Object.entries(change)) {
    if (typeof body === 'string' && !entries.some((entry) => entry.name === name)) {
      entries.push({ name, data: new TextEncoder().encode(body), directory: false, modified: null, executable: false })
    }
  }
  return writeZip(entries)
}
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"'
const DOCUMENT = (body: string) => `<w:document ${W}><w:body>${body}</w:body></w:document>`
const P = (words: string) => `<w:p><w:r><w:t>${words}</w:t></w:r></w:p>`

describe('Word documents, read', () => {
  it('keeps the structure a reader relies on', async () => {
    const html = text(await convert(await fixture('docx/sample.docx'), 'docx', 'html'))
    // The language and the title are the document's own.
    expect(html).toContain('<html lang="en-GB">')
    expect(html).toContain('<title>About Omsett</title>')
    // Headings are headings, at their levels, by the style's name.
    expect(html).toContain('<h1>What it does</h1>')
    expect(html).toContain('<h2>What it converts</h2>')
    expect(html).toContain('<strong>Nothing leaves your device.</strong> It is <em>free</em> and <strong><em>open</em></strong> source')
    expect(html).toContain('<a href="https://omsett.com">omsett.com</a>')
    // A list inside a list, and a numbered list after a bulleted one.
    expect(html.replace(/\n/g, '')).toContain('<ul><li>Pictures</li><li>Data<ul><li>JSON and CSV</li><li>Workbooks</li></ul></li><li>Subtitles</li></ul><ol><li>Drop a file</li><li>Pick a format</li></ol>')
    // The row Word marks as repeating is the table's headers.
    expect(html.replace(/\n/g, '')).toContain('<table><thead><tr><th>Format</th><th>Kind</th></tr></thead><tbody><tr><td>PNG</td><td>Picture</td></tr>')
    expect(html.replace(/\n/g, '')).toContain('<blockquote><p>A quotation, set apart.</p></blockquote>')
    // The picture is carried inside the page, with the description its author gave it.
    expect(html).toMatch(/<img src="data:image\/png;base64,[A-Za-z0-9+/=]+" alt="The Omsett mark: a word in white with a blue square">/)
    expect(html).toContain('E = mc<sup>2</sup>, and H<sub>2</sub>O, and <del>struck</del>.')
  })

  it('leaves out what the document does not say: deletions, hidden text, comments, the author', async () => {
    const html = text(await convert(await fixture('docx/sample.docx'), 'docx', 'html'))
    expect(html).toContain('<p>Files are converted in the tab.</p>')
    for (const gone of ['uploaded to a server', 'SECRET-HIDDEN-TEXT', 'SECRET-COMMENT', 'SECRET-AUTHOR']) expect(html.includes(gone), gone).toBe(false)
  })

  it('becomes Markdown in two steps, with the same structure', async () => {
    const md = text(await convert(await convert(await fixture('docx/sample.docx'), 'docx', 'html'), 'html', 'md'))
    expect(md).toContain('# What it does')
    expect(md).toContain('## What it converts')
    expect(md).toContain('  - JSON and CSV')
    // A list with a list inside is written tight, as a person would write it.
    expect(md).toContain('- Pictures\n- Data\n  - JSON and CSV\n  - Workbooks\n- Subtitles')
    expect(md).toContain('1. Drop a file\n2. Pick a format')
    expect(md).toContain('| Format | Kind')
    expect(md).toContain('> A quotation, set apart.')
    expect(md).toMatch(/!\[The Omsett mark: a word in white with a blue square\]\(data:image\/png;base64,/)
  })

  it('never lets a link in a document be code', async () => {
    const rels =
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      '<Relationship Id="rId4" Target="javascript:alert(1)" TargetMode="External"/></Relationships>'
    const html = text(await convert(await altered({ 'word/_rels/document.xml.rels': rels }), 'docx', 'html'))
    expect(html.includes('javascript')).toBe(false)
    expect(html).toContain('omsett.com')
  })

  it('does not fetch a picture kept on another site, and keeps its description', async () => {
    const original = text((await readZip(await fixture('docx/sample.docx'))).find((entry) => entry.name === 'word/_rels/document.xml.rels')!.data)
    const linked = original.replace('Target="media/image1.png"', 'Target="http://elsewhere.example/track.png" TargetMode="External"')
    const html = text(await convert(await altered({ 'word/_rels/document.xml.rels': linked }), 'docx', 'html'))
    expect(html.includes('elsewhere.example')).toBe(false)
    expect(html).toContain('[Picture: The Omsett mark: a word in white with a blue square]')
  })

  it('refuses what is not a document', async () => {
    const NOT = 'This file is not a valid DOCX document'
    expect(await refusal(convert('not a document', 'docx', 'html'))).toBe(NOT)
    expect(await refusal(convert(await fixture('zip/sample.zip'), 'docx', 'html'))).toBe(NOT)
    expect(await refusal(convert(await fixture('xlsx/sample.xlsx'), 'docx', 'html'))).toBe(NOT)
    expect(await refusal(convert((await fixture('docx/sample.docx')).subarray(0, 2000), 'docx', 'html'))).toBe(NOT)
    expect(await refusal(convert(await altered({ 'word/document.xml': null }), 'docx', 'html'))).toBe(NOT)
    const bomb = `<?xml version="1.0"?><!DOCTYPE x [<!ENTITY a "aaaaaaaaaa">]>${DOCUMENT(P('&a;'))}`
    expect(await refusal(convert(await altered({ 'word/document.xml': bomb }), 'docx', 'html'))).toBe(NOT)
    expect(await refusal(convert(await altered({ 'word/document.xml': DOCUMENT('<w:p/><w:p/>') }), 'docx', 'html'))).toBe('This document has no text in it to convert')
  })

  it('refuses a document nested past any that Word would write', async () => {
    const deep = `${'<w:tbl><w:tr><w:tc>'.repeat(200)}${P('deep')}${'</w:tc></w:tr></w:tbl>'.repeat(200)}`
    expect(await refusal(convert(await altered({ 'word/document.xml': DOCUMENT(deep) }), 'docx', 'html'))).toMatch(/not a valid DOCX document|nested too deeply/)
  })
})

const STYLES = (inner: string) =>
  `<w:styles ${W}>` +
  '<w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:pPr><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/></w:rPr></w:style>' +
  '<w:style w:type="paragraph" w:styleId="Heading2"><w:name w:val="heading 2"/><w:basedOn w:val="Heading1"/><w:pPr><w:outlineLvl w:val="1"/></w:pPr></w:style>' +
  `${inner}</w:styles>`
const NUMBERING =
  `<w:numbering ${W}>` +
  '<w:abstractNum w:abstractNumId="1"><w:lvl w:ilvl="0"><w:numFmt w:val="bullet"/></w:lvl></w:abstractNum>' +
  '<w:abstractNum w:abstractNumId="2"><w:lvl w:ilvl="0"><w:start w:val="1"/><w:numFmt w:val="decimal"/></w:lvl><w:lvl w:ilvl="1"><w:numFmt w:val="bullet"/></w:lvl></w:abstractNum>' +
  '<w:num w:numId="1"><w:abstractNumId w:val="1"/></w:num><w:num w:numId="2"><w:abstractNumId w:val="2"/></w:num>' +
  '<w:num w:numId="3"><w:abstractNumId w:val="2"/><w:lvlOverride w:ilvl="0"><w:startOverride w:val="1"/></w:lvlOverride></w:num>' +
  '</w:numbering>'
const R = (words: string, props = '') => `<w:r>${props ? `<w:rPr>${props}</w:rPr>` : ''}<w:t xml:space="preserve">${words}</w:t></w:r>`
const PS = (style: string, ...runs: string[]) => `<w:p><w:pPr><w:pStyle w:val="${style}"/></w:pPr>${runs.join('')}</w:p>`
const LI = (numId: number, level: number, words: string) => `<w:p><w:pPr><w:numPr><w:ilvl w:val="${level}"/><w:numId w:val="${numId}"/></w:numPr></w:pPr>${R(words)}</w:p>`
/** A document of the given body, with the given styles and footnotes, read to a page and to Markdown. */
async function read(body: string, parts: { styles?: string; footnotes?: string; endnotes?: string; numbering?: string } = {}) {
  const docx = await altered({
    'word/document.xml': DOCUMENT(body),
    'word/styles.xml': STYLES(parts.styles ?? ''),
    'word/numbering.xml': parts.numbering ?? NUMBERING,
    ...(parts.footnotes ? { 'word/footnotes.xml': parts.footnotes } : {}),
    ...(parts.endnotes ? { 'word/endnotes.xml': parts.endnotes } : {}),
  })
  const html = text(await convert(docx, 'docx', 'html'))
  const md = text(await convert(html, 'html', 'md'))
  return { html: html.replace(/\n/g, ''), md }
}

describe('Word documents, read as Word writes them', () => {
  it('keeps footnotes and endnotes, numbered in the order they are met', async () => {
    const footnotes =
      `<w:footnotes ${W}><w:footnote w:type="separator" w:id="-1"><w:p>${R('SEPARATOR')}</w:p></w:footnote>` +
      `<w:footnote w:id="2"><w:p><w:r><w:footnoteRef/></w:r>${R('The first note, with ')}${R('bold', '<w:b/>')}${R('.')}</w:p></w:footnote>` +
      `<w:footnote w:id="7"><w:p>${R('A note never referred to.')}</w:p></w:footnote></w:footnotes>`
    const endnotes = `<w:endnotes ${W}><w:endnote w:id="3"><w:p>${R('An endnote.')}</w:p></w:endnote></w:endnotes>`
    const { html, md } = await read(
      `<w:p>${R('Claimed.')}<w:r><w:rPr><w:vertAlign w:val="superscript"/></w:rPr><w:footnoteReference w:id="2"/></w:r>${R(' Also.')}<w:r><w:endnoteReference w:id="3"/></w:r></w:p>`,
      { footnotes, endnotes },
    )
    expect(html).toContain('Claimed.<sup><a href="#fn-1" id="fnref-1" data-footnote-ref="">1</a></sup> Also.<sup><a href="#fn-2" id="fnref-2" data-footnote-ref="">2</a></sup>')
    expect(html).toContain('<li id="fn-1"><p>The first note, with <strong>bold</strong>.')
    expect(md).toContain('Claimed.[^1] Also.[^2]')
    expect(md).toContain('[^1]: The first note, with **bold**.')
    expect(md).toContain('[^2]: An endnote.')
    for (const gone of ['SEPARATOR', 'never referred', 'Footnotes', '↩']) expect(md.includes(gone), gone).toBe(false)
  })

  it('writes a note once, however often it is referred to, even by itself', async () => {
    const big = 'words '.repeat(2000)
    const footnotes = `<w:footnotes ${W}><w:footnote w:id="1"><w:p>${R(big)}<w:r><w:footnoteReference w:id="1"/></w:r></w:p></w:footnote></w:footnotes>`
    const { md } = await read(`<w:p>${R('Named.')}${'<w:r><w:footnoteReference w:id="1"/></w:r>'.repeat(500)}</w:p>`, { footnotes })
    expect(md.split('[^1]:')).toHaveLength(2)
    expect(md.length).toBeLessThan(big.length + 5000)
  })

  it('keeps the text in text boxes, once, after the paragraph that holds them', async () => {
    const box = (words: string) => `<w:txbxContent><w:p>${R(words)}</w:p></w:txbxContent>`
    const { md } = await read(
      `<w:p>${R('Before the box.')}<w:r><mc:AlternateContent xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006">` +
        `<mc:Choice Requires="wps"><w:drawing><wp:anchor xmlns:wp="w"><wp:docPr id="1" name="Box"/><wps:txbx xmlns:wps="w">${box('Inside the box.')}</wps:txbx></wp:anchor></w:drawing></mc:Choice>` +
        `<mc:Fallback><w:pict><v:shape xmlns:v="v"><v:textbox>${box('Inside the box.')}</v:textbox></v:shape></w:pict></mc:Fallback>` +
        `</mc:AlternateContent></w:r></w:p>${P('After.')}`,
    )
    expect(md).toBe('Before the box.\n\nInside the box.\n\nAfter.\n')
  })

  it('leaves out a shape the document hides, and everything in it', async () => {
    const box = (words: string) => `<w:txbxContent><w:p>${R(words)}</w:p></w:txbxContent>`
    const { md } = await read(
      `<w:p>${R('Shown.')}<w:r><w:drawing><wp:anchor xmlns:wp="w"><wp:docPr id="1" name="Box" hidden="1"/>${box('SECRET-HIDDEN-BOX')}</wp:anchor></w:drawing></w:r>` +
        `<w:r><w:pict><v:shape xmlns:v="v" style="position:absolute;visibility:hidden">${box('SECRET-INVISIBLE-SHAPE')}</v:shape></w:pict></w:r>` +
        `<w:r><w:pict><v:shape xmlns:v="v" style="display: none">${box('SECRET-UNDISPLAYED-SHAPE')}</v:shape></w:pict></w:r>` +
        `<w:r><w:drawing><wp:anchor xmlns:wp="w"><wp:docPr id="2" name="Outer"/><w:txbxContent><w:p>${R('Outer box.')}<w:r><w:drawing><wp:docPr id="3" name="Inner" hidden="true"/>${box('SECRET-INNER-BOX')}</w:drawing></w:r></w:p></w:txbxContent></wp:anchor></w:drawing></w:r></w:p>`,
    )
    expect(md).toBe('Shown.\n\nOuter box.\n')
  })

  it('keeps text wrapped in custom XML and text moved with changes tracked, and not where it moved from', async () => {
    const { md } = await read(
      `<w:customXml w:element="part">${P('In custom XML.')}</w:customXml>` +
        `<w:p><w:customXml w:element="name">${R('Inline custom XML.')}</w:customXml></w:p>` +
        `<w:p><w:moveFrom>${R('WAS-HERE ')}</w:moveFrom><w:moveTo>${R('Moved here.')}</w:moveTo></w:p>`,
    )
    expect(md).toBe('In custom XML.\n\nInline custom XML.\n\nMoved here.\n')
  })

  it('reads lists that their style makes lists, and numbers that go on after an interruption', async () => {
    const styles =
      '<w:style w:type="paragraph" w:styleId="ListBullet"><w:name w:val="List Bullet"/><w:pPr><w:numPr><w:numId w:val="1"/></w:numPr></w:pPr></w:style>'
    const { md } = await read(
      PS('ListBullet', R('Bullet one')) + PS('ListBullet', R('Bullet two')) +
        LI(2, 0, 'Step one') + LI(2, 1, 'A point') + LI(2, 0, 'Step two') + P('Between.') + LI(2, 0, 'Step three') +
        P('A new list.') + LI(3, 0, 'Again one'),
      { styles },
    )
    expect(md).toBe('- Bullet one\n- Bullet two\n\n1. Step one\n   - A point\n2. Step two\n\nBetween.\n\n3. Step three\n\nA new list.\n\n1. Again one\n')
  })

  it('keeps a list going across the empty paragraphs set between its items, and starts another list anew', async () => {
    const { md } = await read(LI(2, 0, 'Step one') + '<w:p/>' + LI(2, 0, 'Step two') + '<w:p><w:pPr><w:ind w:left="0"/></w:pPr></w:p>' + LI(2, 0, 'Step three') + LI(1, 0, 'A bullet') + LI(3, 0, 'Another list'))
    expect(md).toBe('1. Step one\n2. Step two\n3. Step three\n\n- A bullet\n\n1. Another list\n')
  })

  it('numbers a list the document refers to and does not define, as Word draws it: each list counted apart', async () => {
    // Word, tidying, can keep paragraphs' references to lists whose definitions it has dropped.
    const { md } = await read(LI(40, 0, 'First of one') + LI(40, 0, 'Second of one') + P('Between.') + LI(41, 0, 'First of another') + LI(41, 1, 'Inside it') + LI(41, 0, 'Second of another'))
    expect(md).toBe('1. First of one\n2. Second of one\n\nBetween.\n\n1. First of another\n   1. Inside it\n2. Second of another\n')
  })

  it('ends a heading at a line break in it, and keeps the spaces at the edges of bold and slanted words outside them', async () => {
    const { md } = await read(
      `<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr>${R('2. ')}${R('Content and Form', '<w:i/>')}${R('      ')}<w:r><w:br/></w:r>${R('Applications go through Euna.', '<w:b w:val="0"/>')}</w:p>` +
        `<w:p><w:pPr><w:pStyle w:val="Heading2"/></w:pPr>${R('3.')}${R(' Anticipated Dates ', '<w:i/>')}</w:p>` +
        `<w:p>${R('Use the link: ', '<w:b/>')}${R('here', '<w:i/>')}${R(' now.')}</w:p>`,
    )
    expect(md).toBe('## 2. *Content and Form*\n\nApplications go through Euna.\n\n## 3. *Anticipated Dates*\n\n**Use the link:** *here* now.\n')
  })

  it('takes bold, slanted and code from character styles, and headings from the styles they are based on', async () => {
    const styles =
      '<w:style w:type="character" w:styleId="Strong"><w:name w:val="Strong"/><w:rPr><w:b/></w:rPr></w:style>' +
      '<w:style w:type="character" w:styleId="Emph"><w:name w:val="Emphasis"/><w:basedOn w:val="Strong"/><w:rPr><w:b w:val="0"/><w:i/></w:rPr></w:style>' +
      '<w:style w:type="character" w:styleId="HTMLCode"><w:name w:val="HTML Code"/></w:style>' +
      '<w:style w:type="paragraph" w:styleId="Mine"><w:name w:val="My heading"/><w:basedOn w:val="Heading2"/></w:style>' +
      '<w:style w:type="paragraph" w:styleId="TOCHeading"><w:name w:val="TOC Heading"/><w:basedOn w:val="Heading1"/></w:style>'
    const { md } = await read(
      `<w:p>${R('Plain ')}${R('strong', '<w:rStyle w:val="Strong"/>')}${R(' and ')}${R('slanted', '<w:rStyle w:val="Emph"/>')}${R(' and ')}${R('npm test', '<w:rStyle w:val="HTMLCode"/>')}${R(' and ')}${R('ls -l', '<w:rFonts w:ascii="Consolas" w:hAnsi="Consolas"/>')}${R('.')}</w:p>` +
        PS('Mine', R('Based on heading 2')) +
        `<w:p><w:pPr><w:outlineLvl w:val="2"/></w:pPr>${R('Outline level three')}</w:p>` +
        `<w:p><w:pPr><w:outlineLvl w:val="9"/></w:pPr>${R('Body text level')}</w:p>` +
        PS('Heading1', R('Heading words')),
      { styles },
    )
    expect(md).toContain('Plain **strong** and *slanted* and `npm test` and `ls -l`.')
    expect(md).toContain('## Based on heading 2')
    expect(md).toContain('### Outline level three')
    expect(md).toContain('\nBody text level\n')
    // A heading's own style does not make its words bold.
    expect(md).toContain('# Heading words\n')
  })

  it('writes a code block from paragraphs styled as code', async () => {
    const styles = '<w:style w:type="paragraph" w:styleId="SourceCode"><w:name w:val="Source Code"/></w:style>'
    const { md } = await read(
      P('Run this:') + PS('SourceCode', R('function f() {'), '<w:r><w:br/></w:r>', R('  return 1 * 2')) + PS('SourceCode', R('}')) + P('Done.'),
      { styles },
    )
    expect(md).toContain('Run this:\n\n```\nfunction f() {\n  return 1 * 2\n}\n```\n\nDone.')
  })

  it('makes a link of a HYPERLINK field, and of nothing else a field says', async () => {
    const field = (instruction: string, words: string) =>
      `<w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve">${instruction}</w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r>${R(words)}<w:r><w:fldChar w:fldCharType="end"/></w:r>`
    const { md } = await read(
      `<w:p>${R('See ')}${field(' HYPERLINK "https://example.com/reports" ', 'the reports')}${R(', ')}${field(' HYPERLINK \\l "_Ref1" ', 'below')}${R(', ')}${field(' HYPERLINK "javascript:alert(1)" ', 'not a link')}${R(' and ')}${field(' PAGE ', '7')}${R('.')}</w:p>` +
        `<w:p><w:fldSimple w:instr=" HYPERLINK &quot;https://example.com/simple&quot; ">${R('simple')}</w:fldSimple></w:p>`,
    )
    expect(md).toContain('See [the reports](https://example.com/reports), [below](#_Ref1), not a link and 7.')
    expect(md).toContain('[simple](https://example.com/simple)')
    expect(md.includes('javascript')).toBe(false)
  })

  it('leaves out a table of contents Word worked out, which only repeats the headings with page numbers', async () => {
    const { md } = await read(
      `<w:sdt><w:sdtPr><w:docPartObj><w:docPartGallery w:val="Table of Contents"/></w:docPartObj></w:sdtPr><w:sdtContent>${P('Contents')}</w:sdtContent></w:sdt>` +
        `<w:p><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText> TOC \\o "1-3" \\h </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r></w:p>` +
        `<w:p><w:hyperlink w:anchor="_Toc1">${R('Introduction')}<w:r><w:tab/></w:r>${R('1')}</w:hyperlink></w:p>` +
        `<w:p><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>` +
        PS('Heading1', R('Introduction')) + P('Text.'),
    )
    expect(md).toBe('# Introduction\n\nText.\n')
  })

  it('writes superscript and subscript so that x² does not become x2', async () => {
    const up = '<w:vertAlign w:val="superscript"/>'
    const down = '<w:vertAlign w:val="subscript"/>'
    const { md } = await read(`<w:p>${R('x')}${R('2', up)}${R(' and H')}${R('2', down)}${R('O and ')}${R('&lt;b&gt;', up)}</w:p>`)
    expect(md).toContain('x<sup>2</sup> and H<sub>2</sub>O and <sup>&lt;b></sup>')
  })

  it('keeps every paragraph of a table cell apart', async () => {
    const cell = (...paragraphs: string[]) => `<w:tc>${paragraphs.map(P).join('')}</w:tc>`
    const { md } = await read(`<w:tbl><w:tr>${cell('Name')}${cell('Notes')}</w:tr><w:tr>${cell('North')}${cell('First line', 'Second line')}</w:tr></w:tbl>`)
    expect(md).toContain('| North | First line<br>Second line |')
    // A table with no row of headers takes its first row as them, not an empty row.
    expect(md.startsWith('| Name')).toBe(true)
  })
})

describe('Word documents, written', () => {
  const PAGE = `<!doctype html><html lang="fr"><head><title>Le titre</title><style>p{}</style></head><body>
    <h1>Title</h1><p>Hello <strong>bold</strong> <em>it</em> <a href="https://omsett.com">a link</a> <a href="javascript:alert(1)">not a link</a> <code>code</code></p>
    <h2>Second</h2><ul><li>one<ul><li>inner</li></ul></li><li>two</li></ul><ol><li>first</li></ol>
    <table><thead><tr><th>Name</th><th>Kind</th></tr></thead><tbody><tr><td>PNG</td><td>Picture</td></tr></tbody></table>
    <blockquote><p>quoted</p></blockquote><pre><code>line one\n  line two</code></pre>
    <p><img src="data:image/png;base64,PICTURE" alt="A red kite"><img src="https://elsewhere.example/far.png" alt="Far away"><img src="data:text/html;base64,PHNjcmlwdD4=" alt="not a picture"></p>
    <script>alert(2)</script></body></html>`

  it('writes real headings, lists, table headers, language, title and picture descriptions', async () => {
    const picture = Buffer.from(await fixture('_cases/tiny-1x1.png')).toString('base64')
    const parts = await partsOf(await convert(PAGE.replace('PICTURE', picture), 'html', 'docx'))
    const document = parts['word/document.xml']!
    // Headings are in heading styles, which carry an outline level: a screen reader can list them.
    expect(document).toContain('<w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t xml:space="preserve">Title</w:t>')
    expect(document).toContain('<w:pStyle w:val="Heading2"/>')
    expect(parts['word/styles.xml']).toContain('<w:name w:val="heading 2"/>')
    expect(parts['word/styles.xml']).toContain('<w:outlineLvl w:val="1"/>')
    // Lists are lists: bullets (1) and numbers (2), with the inner item a level down.
    expect(document).toContain('<w:numPr><w:ilvl w:val="0"/><w:numId w:val="1"/></w:numPr>')
    expect(document).toContain('<w:numPr><w:ilvl w:val="1"/><w:numId w:val="1"/></w:numPr>')
    expect(document).toContain('<w:numPr><w:ilvl w:val="0"/><w:numId w:val="2"/></w:numPr>')
    // The table's first row is marked as its headers, once.
    expect(document.split('<w:tblHeader/>')).toHaveLength(2)
    // The document says what language it is in, and what it is called.
    expect(parts['word/styles.xml']).toContain('<w:lang w:val="fr"/>')
    expect(parts['docProps/core.xml']).toContain('<dc:title>Le titre</dc:title>')
    // A picture in the page goes into the document with its description.
    expect(document).toContain('descr="A red kite"')
    expect(Object.keys(parts)).toContain('word/media/image1.png')
    // A picture on a website is not fetched: its description is written, linked to where it is.
    expect(document).toContain('[Picture: Far away]')
    expect(parts['word/_rels/document.xml.rels']).toContain('Target="https://elsewhere.example/far.png" TargetMode="External"')
    // Code keeps its line breaks and its indentation.
    expect(document).toContain('line one</w:t><w:br/><w:t xml:space="preserve">  line two')
  })

  it('writes nothing that could run', async () => {
    const parts = await partsOf(await convert(PAGE.replace('PICTURE', 'AAAA'), 'html', 'docx'))
    const everything = Object.values(parts).join('\n')
    for (const gone of ['javascript', 'alert', 'data:text/html', '<script']) expect(everything.includes(gone), gone).toBe(false)
    expect(parts['word/document.xml']).toContain('not a link')
  })

  it('comes back from Word as the page it went in as', async () => {
    const first = text(await convert(await fixture('docx/sample.docx'), 'docx', 'html'))
    const again = text(await convert(await convert(first, 'html', 'docx'), 'docx', 'html'))
    expect(again).toBe(first)
  })

  it('refuses a page with nothing in it', async () => {
    expect(await refusal(convert('<!doctype html><html><head><script>x()</script></head><body></body></html>', 'html', 'docx'))).toBe(
      'This file has no text in it to convert',
    )
  })
})
