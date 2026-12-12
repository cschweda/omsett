import { pandocInfo } from '../info'
import { LANGUAGES } from '../markup/doc-read'
import { escapeHtml } from '../markup/docx-read'
import { describedPage, officeToHtml } from '../markup/index'
import type { ConvertInput, ConvertOutput, Engine } from '../types'
import { outputName, Refusal, throwIfAborted } from '../util'
import { prepareRtf, TABLE_MARK_ON_PAGE } from './rtf'
import { guardPage, GUARDS } from './guard'
import { commandsCanBeFollowed } from './latex'
import { missingParts, prepareText, TEXT_FORMATS } from './text'

// Pandoc, the document converter, built to WebAssembly by the Pandoc project and shipped as it
// is (GPL-2.0-or-later). It is fetched only when a conversion needs it, and given nothing but
// the file: no network, no files of the computer, only a file system that lives in memory.
//
// It reads and writes the kinds of writing that are text with marks in it (reStructuredText,
// LaTeX, Org, AsciiDoc, wiki text, DocBook, notebooks: `text.ts`), each by way of a page, which
// is cleaned on its way in and on its way out. Pandoc runs in its sandbox for all of them.
//
// It reads RTF; Omsett writes RTF itself (markup/rtf-write.ts), with real lists, which Pandoc's
// writer does not make. What Pandoc reads is never trusted: the RTF is first walked by Omsett's
// own code (rtf.ts), which takes out words deleted with changes tracked and refuses what nests
// too deep; and the page Pandoc makes is cleaned as every page is (`officeToHtml`), its
// pictures checked to be what they say.

/** The most text an RTF file may hold. Pictures are written into it as text, two letters to a byte. */
const MAX_RTF_BYTES = 64 * 1024 * 1024

interface Pandoc {
  convert(options: Record<string, unknown>, stdin: string, files: Record<string, string | Blob>): Promise<{ stdout: string; stderr: string; files: Record<string, Blob>; warnings?: Array<{ type?: string; path?: string }> }>
}
export interface PandocHost {
  /** Pandoc itself, as bytes: verified in a browser, read from the package in Node. */
  wasm(): Promise<Uint8Array>
  /** The package's own loader, which starts Pandoc from those bytes and fetches nothing. */
  core(): Promise<{ createPandocInstance(wasm: Uint8Array): Promise<Pandoc> }>
}

const SIGNATURES: Record<string, number[]> = {
  png: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A],
  jpeg: [0xFF, 0xD8, 0xFF],
  gif: [0x47, 0x49, 0x46, 0x38],
}

/** Pictures Pandoc carried into the page: kept only where their bytes are what they say; never with a description Pandoc made up. */
function checkedPictures(html: string): string {
  return html.replace(/<img\b[^>]*>/gi, (tag) => {
    const src = /\ssrc="data:image\/(png|jpeg|gif);base64,([a-z0-9+/=]+)"/i.exec(tag)
    // "image" is what Pandoc calls a picture that has no description. It is not one.
    const stated = /\salt="([^"]*)"/i.exec(tag)?.[1] ?? ''
    const alt = stated === 'image' ? '' : stated
    let ok = false
    if (src) {
      try {
        const head = atob(src[2]!.slice(0, 24))
        ok = SIGNATURES[src[1]!.toLowerCase()]!.every((byte, i) => head.charCodeAt(i) === byte)
      } catch {
        ok = false
      }
    }
    if (!ok) return alt ? `[Picture: ${alt}]` : ''
    return `<img src="data:image/${src![1]!.toLowerCase()};base64,${src![2]}" alt="${alt}">`
  })
}

/**
 * A list Pandoc split in two. Its RTF reader ends a list where an item comes back from a list
 * inside it, and starts another, so that a numbered list starts again at 1. Two lists of one
 * kind with nothing between them are one list, and are written as one.
 */
function rejoined(html: string): string {
  return html.replace(/<\/ul>\s*<ul>/g, '').replace(/<\/ol>\s*<ol type="1">/g, '')
}

/**
 * Each table whose first row the RTF marks as its headings, with that row made the table's head.
 * Pandoc writes tables in the order the file has them; where it wrote another number of tables
 * than the file holds, which is which cannot be known, and none is changed.
 */
function headings(html: string, headed: boolean[]): string {
  const tables = html.match(/<table>/g)?.length ?? 0
  if (tables !== headed.length || !headed.includes(true)) return html
  let n = 0
  return html.replace(/<table>\s*<tbody>\s*(<tr>[\s\S]*?<\/tr>)/g, (whole, row: string) => {
    if (!headed[n++]) return whole
    return `<table><thead>${row.replace(/<td>/g, '<th>').replace(/<\/td>/g, '</th>')}</thead><tbody>`
  })
}

/** The most of a page that is written as marks. The same as the markup engine reads. */
const MAX_PAGE_BYTES = 16 * 1024 * 1024

/**
 * Two of Pandoc 3.10's slips with tables, mended without changing what the document says. Its
 * AsciiDoc reader takes the last row of every table for a footer, whether or not the table has
 * one; and a wiki table with no row of headings is given an empty one.
 */
const WIKIS = new Set(['creole', 'tikiwiki', 'twiki', 'dokuwiki', 'mediawiki', 'vimwiki', 'muse'])

function mended(html: string, format: string, source: string): string {
  let out = html
    // A note, as the Word reader writes one, so that every writer after this knows it for a note.
    .replace(/<a href="#fn(\d+)" class="footnote-ref"[^>]*><sup>\d+<\/sup><\/a>/g, '<sup><a href="#fn-$1" id="fnref-$1" data-footnote-ref>$1</a></sup>')
    .replace(/<a href="#fnref(\d+)" class="footnote-back"[^>]*>[^<]*<\/a>/g, ' <a href="#fnref-$1" data-footnote-backref>↩</a>')
    .replace(/<section id="footnotes"[^>]*>\s*(?:<hr \/>\s*)?<ol>([\s\S]*?)<\/ol>\s*<\/section>/, (_, notes: string) => `<section data-footnotes><ol>${notes.replace(/<li id="fn(\d+)">/g, '<li id="fn-$1">')}</ol></section>`)
    // "Note" or "Warning" over a part set apart is its label, and is shown as one. Where the
    // document gives the part no label of its own, it has the one its kind is shown with.
    .replace(/<div class="(note|warning|tip|caution|important)">\s*<div class="title">([^<]*(?:<(?!\/div>)[^<]*)*)<\/div>/g, (_, kind: string, inside: string) => {
      const label = inside.replace(/^\s*<p>|<\/p>\s*$/g, '').trim()
      return `<div><p><strong>${label !== '' ? label : kind[0]!.toUpperCase() + kind.slice(1)}</strong></p>`
    })
    .replace(/<div class="title">\s*<p>([\s\S]*?)<\/p>\s*<\/div>/g, '<p><strong>$1</strong></p>')
    // Vimwiki's boxes to tick, which Pandoc marks and does not draw.
    .replace(/<li>(\s*(?:<p>)?)<span class="done([0-4])"><\/span>/g, (_, open: string, done: string) => `<li>${open}<input type="checkbox" disabled=""${done === '4' ? ' checked=""' : ''} /> `)
    // A link to another page of a wiki goes to a page that is not here. Its words stay.
    .replace(/<a href="[^"]*" class="wikilink"[^>]*>([\s\S]*?)<\/a>/g, '$1')
    // No address is empty, and none has a space or a quotation mark in it: such a link is words that a reader took for one.
    .replace(/<a href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, (whole, address: string, words: string) => (address === '' || /\s|&quot;|&#x22;|&#34;/.test(address) ? words : whole))
    // A source referred to by name, with no list of sources to find it in: the name, as LaTeX's own "[?]" would mark it.
    .replace(/<span class="citation" data-cites="([^"]*)">\s*<\/span>/g, '[$1]')
    .replace(/<span class="deleted">([\s\S]*?)<\/span>/g, '<del>$1</del>')
    .replace(/<span class="inserted">([\s\S]*?)<\/span>/g, '<ins>$1</ins>')
  // In a wiki, a link that is not a whole address is the name of another page of the wiki.
  if (WIKIS.has(format)) out = out.replace(/<a href="(?![a-z][a-z0-9+.-]*:|#)[^"]*"[^>]*>([\s\S]*?)<\/a>/gi, '$1')
  // Djot's boxes to tick, which Pandoc's reader leaves as brackets.
  if (format === 'djot') out = out.replace(/<li>(\s*(?:<p>)?)\[([ xX])\] /g, (_, open: string, mark: string) => `<li>${open}<input type="checkbox" disabled=""${mark === ' ' ? '' : ' checked=""'} /> `)
  // Pandoc gives every heading a name to link to, made from its words. Those the document
  // itself links to are kept; the rest are Pandoc's and not the document's.
  const linked = new Set([...out.matchAll(/\shref="#([^"]+)"/g)].map((link) => link[1]))
  out = out
    .replace(/\sid="([^"]*)"/g, (whole, id: string) => (linked.has(id) ? whole : ''))
    .replace(/\sclass="[^"]*"/g, '')
    // Words in square brackets after an @ are taken for a reference to a list of sources. There is no such list here.
    .replace(/(<span)\sdata-cites="[^"]*"/g, '$1')
    .replace(/<span>\s*<\/span>/g, '')
    // A span that says nothing about its words is only Pandoc's note of how they were grouped.
    .replace(/<span>((?:(?!<\/?span[\s>])[\s\S])*?)<\/span>/g, '$1')
    .replace('<section data-footnotes>', '<section data-footnotes class="footnotes"><h2 id="footnote-label" class="sr-only">Notes</h2>')
  // A link to a place in the document that the document does not have goes nowhere. Its words stay.
  const places = new Set([...out.matchAll(/\sid="([^"]+)"/g)].map((place) => place[1]))
  out = out.replace(/<a href="#([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, (whole, place: string, words: string) => (places.has(place) ? whole : words))
  out = out.replace(/<thead>\s*<tr[^>]*>(?:\s*<th[^>]*>\s*<\/th>)+\s*<\/tr>\s*<\/thead>/g, '')
  if (format === 'asciidoc' && !/\bfooter\b/.test(source)) out = out.replace(/<\/tbody>\s*<tfoot>([\s\S]*?)<\/tfoot>/g, '$1</tbody>')
  return out
}

/**
 * In AsciiDoc a value named at the top may be an address, used as "{site}[words]". Asciidoctor
 * makes a link of that; Pandoc's reader puts the value in too late to see one, and writes the
 * brackets out as letters. The value is put in here, and only there: just before a link's words.
 */
function valuesAsAddresses(format: string, text: string): string {
  if (format !== 'asciidoc') return text
  const values = new Map<string, string>()
  for (const entry of text.matchAll(/^:(\w[\w-]*):[ \t]+((?:https?|mailto):\S+)[ \t]*$/gm)) values.set(entry[1]!.toLowerCase(), entry[2]!)
  if (values.size === 0) return text
  return text.replace(/\{(\w[\w-]*)\}(?=\[)/g, (whole, name: string) => values.get(name.toLowerCase()) ?? whole)
}

/**
 * The list of sources at the back of a journal article. Pandoc keeps it aside for a tool that
 * sets references in a journal's style, and so writes none of it; an article would lose its
 * references. Each is written here as its words, in the order the article has them.
 */
function sourcesListed(text: string, titled: boolean): string {
  const list = /<ref-list\b[^>]*>([\s\S]*?)<\/ref-list>/.exec(text)?.[1]
  if (list === undefined) return ''
  const words = (xml: string) =>
    escapeHtml(
      xml
        .replace(/<[^>]*>/g, ' ')
        .replace(/&#x([0-9a-f]{1,6});|&#(\d{1,7});/gi, (whole, hex?: string, decimal?: string) => {
          const point = hex ? Number.parseInt(hex, 16) : Number(decimal)
          return point > 31 && point <= 0x10FFFF && !(point >= 0xD800 && point <= 0xDFFF) ? String.fromCodePoint(point) : ' '
        })
        .replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&apos;', "'").replaceAll('&amp;', '&')
        .replace(/\s+/g, ' ')
        .trim(),
    )
  const sources = [...list.matchAll(/<ref\b[^>]*>([\s\S]*?)<\/ref>/g)].map((source) => words(source[1]!.replace(/<label\b[^>]*>[\s\S]*?<\/label>/g, ''))).filter((source) => source !== '')
  if (sources.length === 0) return ''
  const heading = words(/^\s*<title\b[^>]*>([\s\S]*?)<\/title>/.exec(list)?.[1] ?? '') || 'References'
  const level = titled ? 2 : 1
  return `<h${level}>${heading}</h${level}><ol>${sources.map((source) => `<li>${source}</li>`).join('')}</ol>`
}

/** Textile's notes at the foot ("fn1. …") that no "[1]" in the text points to, which Pandoc leaves out. */
function notesNothingPointsTo(text: string): number {
  return [...text.matchAll(/^fn(\d+)\.\s/gm)].filter((note) => !text.includes(`[${note[1]}]`)).length
}

export function createPandocEngine(host: PandocHost): Engine {
  let started: Promise<Pandoc> | null = null
  const start = () =>
    (started ??= (async () => {
      const [core, wasm] = await Promise.all([host.core(), host.wasm()])
      return core.createPandocInstance(wasm)
    })().catch((error: unknown) => {
      started = null
      throw error
    }))

  async function rtfToHtml(input: ConvertInput): Promise<string> {
    if (input.blob.size > MAX_RTF_BYTES) throw new Refusal('This document is too large to convert in a browser')
    // RTF is written in one byte to a letter; letters beyond those are given by number, inside the file.
    const bytes = new Uint8Array(await input.blob.arrayBuffer())
    let text = ''
    for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
    const { rtf, language, headed } = prepareRtf(text)
    const pandoc = await start()
    throwIfAborted(input.signal)
    input.onProgress(0.4)
    // No wrapping: Pandoc would otherwise break long lines where spaces are.
    const made = await pandoc.convert({ from: 'rtf', to: 'html', standalone: true, 'embed-resources': true, wrap: 'none' }, rtf, {})
    // Given a title, Pandoc writes a block at the top of the page with the title and the author.
    // The author is never carried across, and the title is the page's own; the block goes.
    const body = (/<body[^>]*>([\s\S]*)<\/body>/i.exec(made.stdout)?.[1] ?? '').replace(/<header id="title-block-header">[\s\S]*?<\/header>/i, '')
    if (body.replace(/<[^>]*>/g, '').trim() === '' && !/<img\b/i.test(body)) throw new Refusal('This document has no text in it to convert')
    const title = /<title>([^<]*)<\/title>/i.exec(made.stdout)?.[1]?.trim() ?? ''
    input.onProgress(0.8)
    return officeToHtml(
      {
        body: headings(checkedPictures(rejoined(body.replace(TABLE_MARK_ON_PAGE, ''))), headed),
        // A document that gives no title is called "stdin" by Pandoc, after where it read it from.
        title: title !== '' && title !== 'stdin' ? unescapeHtml(title) : null,
        language: (language !== null && LANGUAGES[language]) || null,
      },
      input.name,
    )
  }

  /**
   * What every run is given. In its sandbox Pandoc opens no file but those it is handed, and
   * it is handed none: a document that asks for another file to be put into it gets nothing.
   * No wrapping, since Pandoc would otherwise break long lines where spaces are; no colouring
   * of code, which is written as spans and links that are not the document's.
   */
  const SAFE = { sandbox: true, wrap: 'none', 'syntax-highlighting': 'none' }

  async function textToHtml(input: ConvertInput): Promise<{ html: string; note?: string }> {
    const spec = TEXT_FORMATS[input.from.id]!
    const text = valuesAsAddresses(input.from.id, prepareText(input.from.id, input.from.name, new Uint8Array(await input.blob.arrayBuffer())))
    // A LaTeX document's own commands are followed only where that is known to end (`latex.ts`).
    const followed = input.from.id !== 'latex' || commandsCanBeFollowed(text)
    const from = followed ? spec.from : 'latex-latex_macros'
    const pandoc = await start()
    throwIfAborted(input.signal)
    input.onProgress(0.3)
    const read = async (shift: number) => {
      const made = await pandoc.convert({ ...SAFE, from, to: 'html', standalone: true, 'shift-heading-level-by': shift }, text, {})
      // AsciiDoc is the one that stops at a file it cannot find, where the others go on without it.
      if (/not found in resource path/.test(made.stderr)) throw new Refusal(`This ${input.from.name} document is made of several files (it includes others), and only this one was given. Omsett cannot put them together`)
      if (made.stdout.trim() === '') throw new Refusal(`This file could not be read as ${input.from.name}`)
      return made
    }
    let made = await read(0)
    // A document with a title of its own has it at the top of the page, as its one main
    // heading, and its sections a level below. Who wrote it is not carried across.
    const block = /<header id="title-block-header">([\s\S]*?)<\/header>/i
    let top = ''
    if (spec.titled && block.test(made.stdout)) {
      made = await read(1)
      const header = block.exec(made.stdout)?.[1] ?? ''
      const title = /<h1 class="title">([\s\S]*?)<\/h1>/i.exec(header)?.[1]?.trim() ?? ''
      const under = [...header.matchAll(/<p class="(?:subtitle|date)">[\s\S]*?<\/p>/gi)].map((part) => part[0].replace(/ class="[a-z]+"/, '')).join('')
      const summary = /<div class="abstract">[\s\S]*?<\/div>\s*$/i.exec(header.trim())?.[0] ?? ''
      top = (title !== '' ? `<h1>${title}</h1>` : '') + under + summary
    }
    throwIfAborted(input.signal)
    const body = top + (/<body[^>]*>([\s\S]*)<\/body>/i.exec(made.stdout)?.[1] ?? '').replace(block, '') + (input.from.id === 'jats' ? sourcesListed(text, top !== '') : '')
    if (body.replace(/<[^>]*>/g, '').trim() === '' && !/<img\b/i.test(body)) throw new Refusal('This document has no text in it to convert')
    const title = /<title>([^<]*)<\/title>/i.exec(made.stdout)?.[1]?.trim() ?? ''
    // The language the document gives for itself, or else the one chosen for it.
    const stated = /<html[^>]*\slang="([a-z]{2,3}(?:-[a-z0-9]{2,8}){0,3})"/i.exec(made.stdout.slice(0, 2048))?.[1]
    const chosen = typeof input.options.language === 'string' && /^[a-z]{2,3}(?:-[a-z0-9]{2,8}){0,3}$/i.test(input.options.language) ? input.options.language : null
    input.onProgress(0.8)
    const html = await officeToHtml(
      {
        body: mended(checkedPictures(body), input.from.id, text),
        title: title !== '' && title !== 'stdin' ? unescapeHtml(title) : null,
        language: stated ?? chosen,
      },
      input.name,
    )
    const missing = missingParts(made.warnings)
    const notes: string[] = []
    if (missing > 0) notes.push(`This document asks for ${missing === 1 ? 'another file' : `${missing} other files`} to be put into it, which Omsett was not given. ${missing === 1 ? 'That part is' : 'Those parts are'} missing from the result.`)
    if (!followed) notes.push('This document defines commands of its own in a way Omsett does not follow. Where it uses them, what they stand for is missing from the result.')
    const unread = input.from.id === 'textile' ? notesNothingPointsTo(text) : 0
    if (unread > 0) notes.push(`${unread === 1 ? 'A note at the foot of this document has' : `${unread} notes at the foot of this document have`} nothing in the text pointing to ${unread === 1 ? 'it, and was' : 'them, and were'} left out.`)
    return { html, note: notes.length > 0 ? notes.join(' ') : undefined }
  }

  async function htmlToMarks(input: ConvertInput): Promise<{ text: string; note?: string }> {
    const spec = TEXT_FORMATS[input.to.id]!
    if (input.blob.size > MAX_PAGE_BYTES) throw new Refusal('This file is too large to convert as text')
    // Letters the format would read as marks are guarded before Pandoc writes the page (`guard.ts`).
    const page = await describedPage(await input.blob.text(), input.name, (tree) => guardPage(tree, GUARDS[input.to.id]))
    if (page.html.replace(/<head>[\s\S]*?<\/head>/i, '').replace(/<[^>]*>/g, '').trim() === '') throw new Refusal('This file has no text in it to convert')
    // A page with one main heading has it as its title. Where the format shows a title of its
    // own, that heading becomes it and the rest move up a level; otherwise it would be said twice.
    const mains = page.html.match(/<h1[\s>]/g)?.length ?? 0
    const firstHeading = /<h([1-6])[\s>]/.exec(page.html)?.[1]
    let promoted = spec.titled && mains === 1 && firstHeading === '1'
    let source = page.html
    if (spec.outline) {
      // An outline is headings, and words belong to the heading above them. Words above every
      // heading would belong to none and be left out, so the page's title is made their heading;
      // and a main heading with words of its own stays an entry, to keep them.
      const body = /<body[^>]*>([\s\S]*)<\/body>/i.exec(source)?.[1] ?? source
      const words = (stretch: string) => stretch.replace(/<[^>]*>/g, '').trim() !== ''
      const above = /^([\s\S]*?)<h[1-6][\s>]/.exec(body)?.[1] ?? body
      if (words(above)) {
        source = source.replace(/<body[^>]*>/i, (open) => `${open}<h1>${escapeHtml(page.title || input.name)}</h1>`)
        promoted = false
      } else if (promoted && words(/<\/h1>([\s\S]*?)(?:<h[1-6][\s>]|$)/.exec(body)?.[1] ?? '')) promoted = false
    }
    // A title that only repeats the first heading, or the file's name, is not said again above it.
    const html = promoted || !spec.titled || spec.outline ? source.replace(/<title>[\s\S]*?<\/title>\n?/i, '') : source
    const pandoc = await start()
    throwIfAborted(input.signal)
    input.onProgress(0.4)
    // Without names for the headings made up from their words: a page that names none has none.
    const made = await pandoc.convert({ ...SAFE, from: 'html-auto_identifiers', to: spec.to, standalone: true, 'shift-heading-level-by': promoted ? -1 : 0 }, html, {})
    if (made.stdout.trim() === '') throw new Error(`Pandoc wrote nothing as ${input.to.id}: ${made.stderr.slice(0, 200)}`)
    const text = page.restore(made.stdout)
    return { text: text.endsWith('\n') ? text : `${text}\n`, note: page.pictures > 0 ? `${page.pictures === 1 ? 'A picture was' : `${page.pictures} pictures were`} left out: ${input.to.name} is text, and holds a picture only as its description.` : undefined }
  }

  return {
    ...pandocInfo,
    available: async () => typeof WebAssembly !== 'undefined',
    load: async () => void (await start()),
    async convert(input: ConvertInput): Promise<ConvertOutput[]> {
      throwIfAborted(input.signal)
      const pair = `${input.from.id}>${input.to.id}`
      let written: string
      let note: string | undefined
      if (pair === 'rtf>html') written = await rtfToHtml(input)
      else if (input.to.id === 'html' && TEXT_FORMATS[input.from.id]?.from) ({ html: written, note } = await textToHtml(input))
      else if (input.from.id === 'html' && TEXT_FORMATS[input.to.id]?.to) ({ text: written, note } = await htmlToMarks(input))
      else throw new Error(`The pandoc engine does not convert ${pair}`)
      input.onProgress(1)
      return [{ name: outputName(input.name, input.to), format: input.to.id, blob: new Blob([written as BlobPart], { type: input.to.mime[0] }), ...(note ? { note } : {}) }]
    },
  }
}

const unescapeHtml = (text: string) => text.replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&amp;', '&')
