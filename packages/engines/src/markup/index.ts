import { markupInfo } from '../info'
import type { ConvertInput, ConvertOutput, Engine } from '../types'
import { outputName, Refusal, safeBaseName, throwIfAborted } from '../util'
import { readDoc } from './doc-read'
import { writeZip } from '../archive/zip'
import { isA, readDocx, type ReadDocument } from './docx-read'
import { readOdp } from './odp-read'
import { readOdt } from './odt-read'
import { readPpt } from './ppt-read'
import { readPptx } from './pptx-read'
import { writeDocx } from './docx-write'
import { writeOdt } from './odt-write'
import { writeRtf } from './rtf-write'

// Markdown and HTML, each to the other. Both are read into a tree of headings, paragraphs,
// lists, tables and links, cleaned, and written out from the tree. Nothing a file holds is run,
// and nothing that could run is written: no scripts, no handlers, no links that are code.

/** Larger than this is not read. A long book in Markdown is about 1 MB. */
const MAX_MARKUP_BYTES = 16 * 1024 * 1024

const TOO_DEEP = 'This file is nested too deeply to convert'
/** A line indented further than this is inside a hundred lists or more. */
const DEEP_INDENT = 200
/** A few such lines may be a wide piece of quoted code. More is nesting for its own sake. */
const MAX_DEEP_LINES = 50

/**
 * Markdown nests by indenting, and reading it slows sharply with depth: a list a thousand
 * levels deep takes most of a minute. Depth like that is refused before any reading starts.
 */
function refuseDeepMarkdown(text: string): void {
  let deep = 0
  for (const line of text.split('\n')) {
    if (line.length <= DEEP_INDENT) continue
    let indent = 0
    while (indent < line.length && (line[indent] === ' ' || line[indent] === '\t')) indent++
    if (indent > DEEP_INDENT && ++deep > MAX_DEEP_LINES) throw new Refusal(TOO_DEEP)
  }
  // HTML written inside the Markdown nests too, and is read after the Markdown's own depth
  // has been checked. Counted here as tags opened and not yet closed.
  const VOID = /^(?:area|base|br|col|embed|hr|img|input|link|meta|source|track|wbr)$/i
  let open = 0
  for (const tag of text.matchAll(/<(\/?)([a-z][a-z0-9-]*)\b[^<>]*?(\/?)>/gi)) {
    if (VOID.test(tag[2]!) || tag[3]) continue
    open = tag[1] ? Math.max(0, open - 1) : open + 1
    if (open > MAX_DEPTH) throw new Refusal(TOO_DEEP)
  }
}

/**
 * A tag the cleaner does not keep is taken away and what was inside it left in its place. The
 * cleaner does that itself, but by handing every child to one call, and a tag with a hundred
 * thousand children is more than a call can take: a long page inside <main>, or inside <body>,
 * was refused as "nested too deeply" when it was not nested at all. Done here first, one
 * child at a time, so the cleaner never meets such a tag.
 */
function liftUnknown(schema: { tagNames?: readonly string[] | null; strip?: readonly string[] | null }) {
  const kept = new Set(schema.tagNames ?? [])
  const dropped = new Set(schema.strip ?? [])
  return (tree: Tree) => {
    const pending = [tree]
    while (pending.length > 0) {
      const node = pending.pop()!
      if (!node.children) continue
      const children: Tree[] = []
      const work: Tree[] = []
      pushAll(work, node.children)
      while (work.length > 0) {
        const child = work.pop()!
        if (child.type !== 'element' || kept.has(child.tagName ?? '')) children.push(child)
        // Dropped whole, with what is in it; or opened, and what is in it looked at in turn.
        else if (!dropped.has(child.tagName ?? '')) pushAll(work, child.children)
      }
      node.children = children
      pushAll(pending, children)
    }
  }
}

/** Children onto a stack, last first, so that they come off in the order they are written.
 *  One at a time: handing a hundred thousand of them to one call is more than a call can take. */
function pushAll(stack: Tree[], children: Tree[] | undefined): void {
  if (!children) return
  for (let i = children.length - 1; i >= 0; i--) stack.push(children[i]!)
}

export interface Tree {
  type: string
  tagName?: string
  value?: string
  children?: Tree[]
}

/** Parts of a page that are not its content, removed whole: their text is not text to keep. */
const NOT_CONTENT = new Set(['head', 'script', 'style', 'template', 'noscript', 'iframe', 'object', 'embed', 'svg', 'math'])

/** Removes those parts, without recursion: a page may be nested as deep as its author liked. */
function withoutChrome() {
  return (tree: Tree) => {
    const pending = [tree]
    while (pending.length > 0) {
      const node = pending.pop()!
      if (!node.children) continue
      node.children = node.children.filter((child) => !(child.type === 'element' && NOT_CONTENT.has(child.tagName ?? '')))
      pushAll(pending, node.children)
    }
  }
}

/** Deeper than this is not writing. How deep a reader can go before it fails differs from one
 *  browser to the next, so the limit is stated here and is the same in all of them. */
const MAX_DEPTH = 256

/** Refuses a tree nested past the limit. Walked with a list, not by calling itself. */
function limitDepth() {
  return (tree: Tree) => {
    const pending: Array<[Tree, number]> = [[tree, 0]]
    while (pending.length > 0) {
      const [node, depth] = pending.pop()!
      if (depth > MAX_DEPTH) throw new Refusal(TOO_DEEP)
      for (const child of node.children ?? []) pending.push([child, depth + 1])
    }
  }
}

/** The words of the first top heading, for the page's title. */
function firstHeading(tree: Tree): string | null {
  const pending = [tree]
  while (pending.length > 0) {
    const node = pending.pop()!
    if (node.type === 'element' && node.tagName === 'h1') {
      let words = ''
      const inside = [node]
      while (inside.length > 0) {
        const part = inside.pop()!
        if (part.type === 'text') words += part.value ?? ''
        pushAll(inside, part.children)
      }
      return words.replace(/\s+/g, ' ').trim() || null
    }
    pushAll(pending, node.children)
  }
  return null
}

const escapeText = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')

/** Languages written from right to left, which a page must also be told. */
const RIGHT_TO_LEFT = new Set(['ar', 'he', 'fa', 'ur', 'ps', 'sd', 'yi', 'dv', 'ug', 'ckb'])

/**
 * The language option → a tag fit to write into a page: "en", "pt-BR", "zh-Hant". Anything that
 * is not shaped like one is replaced by English, so nothing typed here can break out of the
 * attribute it is written in.
 */
function languageTag(value: unknown): string {
  return typeof value === 'string' && /^[a-z]{2,3}(?:-[a-z0-9]{2,8}){0,3}$/i.test(value) ? value : 'en'
}

async function markdownToHtml(text: string, name: string, language: string): Promise<string> {
  const [{ unified }, parse, gfm, toHtml, raw, sanitize, stringify] = await Promise.all([
    import('unified'),
    import('remark-parse'),
    import('remark-gfm'),
    import('remark-rehype'),
    import('rehype-raw'),
    import('rehype-sanitize'),
    import('rehype-stringify'),
  ])
  let title: string | null = null
  const body = await unified()
    .use(parse.default)
    .use(gfm.default)
    .use(limitDepth)
    // HTML written inside the Markdown is kept, then cleaned with everything else.
    .use(toHtml.default, { allowDangerousHtml: true, clobberPrefix: '' })
    .use(raw.default)
    // And checked again, now that the HTML inside the Markdown is part of the tree.
    .use(limitDepth)
    .use(withoutChrome)
    // Ids are left as written, so a footnote's link still finds its note. Prefixing them guards
    // a page's own scripts against names in the content, and this page has no scripts.
    .use(liftUnknown, sanitize.defaultSchema)
    .use(sanitize.default, { ...sanitize.defaultSchema, clobberPrefix: '' })
    .use(() => (tree: Tree) => {
      title = firstHeading(tree)
    })
    .use(stringify.default)
    .process(text)
  return [
    '<!doctype html>',
    // Markdown does not say what language it is written in. A page has to, so that it is read
    // aloud and hyphenated properly; the person converting chooses it.
    `<html lang="${language}"${RIGHT_TO_LEFT.has(language.split('-')[0]!.toLowerCase()) ? ' dir="rtl"' : ''}>`,
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeText(title ?? safeBaseName(name))}</title>`,
    '</head>',
    '<body>',
    String(body).trimEnd(),
    '</body>',
    '</html>',
    '',
  ].join('\n')
}

/** What to do with a picture carried inside a page, on the way to Markdown. */
type Pictures = 'inside' | 'apart' | 'descriptions'
const EXTENSION: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp' }

/**
 * Pictures carried inside a page as data: addresses. Left inside, a Markdown file holds them as
 * long runs of letters that no editor shows and few accept. Put apart, each becomes a file in
 * `images/`, named by its place among them, and the Markdown links to it; the same picture twice
 * is one file. A picture whose bytes are not the kind it says is not carried: its description
 * is written in its place. With descriptions only, every picture is its description.
 */
function picturesAs(mode: Pictures, files: Map<string, { name: string; data: Uint8Array }>) {
  return (tree: Tree) => {
    if (mode === 'inside') return
    const pending = [tree]
    while (pending.length > 0) {
      const node = pending.pop()!
      if (!node.children) continue
      node.children = node.children.map((kid) => {
        const element = kid as Element
        if (element.type !== 'element' || element.tagName !== 'img') return kid
        const src = String(element.properties?.src ?? '')
        const alt = String(element.properties?.alt ?? '').trim()
        const described: Tree = { type: 'text', value: alt ? `[Picture: ${alt}]` : '' }
        if (mode === 'descriptions') return described
        const data = /^data:(image\/(?:png|jpeg|gif|webp));base64,([a-z0-9+/=]+)$/i.exec(src)
        if (!data) return kid
        const known = files.get(src)
        if (known) {
          element.properties!.src = known.name
          return kid
        }
        const type = data[1]!.toLowerCase()
        let bytes: Uint8Array
        try {
          bytes = Uint8Array.from(atob(data[2]!), (letter) => letter.charCodeAt(0))
        } catch {
          return described
        }
        if (!isA(type, bytes)) return described
        const name = `images/picture-${files.size + 1}.${EXTENSION[type]}`
        files.set(src, { name, data: bytes })
        element.properties!.src = name
        return kid
      })
      pushAll(pending, node.children)
    }
  }
}

async function htmlToMarkdown(text: string, pictures: Pictures = 'inside', files = new Map<string, { name: string; data: Uint8Array }>()): Promise<string> {
  const [{ unified }, parse, sanitize, toMarkdown, gfm, stringify] = await Promise.all([
    import('unified'),
    import('rehype-parse'),
    import('rehype-sanitize'),
    import('rehype-remark'),
    import('remark-gfm'),
    import('remark-stringify'),
  ])
  const written = await unified()
    .use(parse.default)
    .use(limitDepth)
    .use(withoutChrome)
    // A picture carried inside the page stays inside the Markdown, as the same data: address.
    .use(liftUnknown, sanitize.defaultSchema)
    .use(sanitize.default, { ...withPictures(sanitize.defaultSchema), clobberPrefix: 'user-content-' })
    .use(onlyPictures)
    .use(nestedTablesAsLines)
    .use(picturesAs, pictures, files)
    .use(toMarkdown.default, { handlers: MARKDOWN_HANDLERS as never })
    .use(gfm.default)
    .use(tidyMarkdown)
    .use(stringify.default, { bullet: '-', emphasis: '*', fences: true, rule: '-' })
    .process(text)
  return String(written)
}

interface Element extends Tree {
  properties?: Record<string, unknown>
}
interface Md {
  type: string
  value?: string
  ordered?: boolean | null
  start?: number | null
  children?: Md[]
  [key: string]: unknown
}
/** What rehype-remark hands a handler: enough of it to read an element's children. */
interface ToMarkdown {
  all(node: Element): Md[]
  toFlow(nodes: Md[]): Md[]
  patch(from: Element, to: Md): void
}

/** The words of an element, as they read. */
function wordsOf(node: Tree): string {
  let words = ''
  const pending = [node]
  while (pending.length > 0) {
    const part = pending.pop()!
    if (part.type === 'text') words += part.value ?? ''
    pushAll(pending, part.children)
  }
  return words
}
const htmlText = (words: string) => words.replaceAll('&', '&amp;').replaceAll('<', '&lt;')
/** The name a note goes by in Markdown, from the address of its link or its own id: "fn-3" → "3". */
const noteLabel = (address: string) => address.replace(/^#/, '').replace(/^(?:user-content-)+/, '').replace(/^fn-?/, '') || '1'
const isNoteLink = (node: Tree) => node.type === 'element' && node.tagName === 'a' && (node as Element).properties?.dataFootnoteRef !== undefined
const isBackLink = (node: Tree) => node.type === 'element' && node.tagName === 'a' && (node as Element).properties?.dataFootnoteBackref !== undefined

/** The inside of a block, as words on one line: Markdown's tables hold nothing else. */
function inOneLine(nodes: Md[], depth = 0): Md[] {
  if (depth > MAX_DEPTH) throw new Refusal(TOO_DEEP)
  const lines: Md[][] = []
  for (const node of nodes) {
    if (node.type === 'paragraph' || node.type === 'heading') lines.push(node.children ?? [])
    else if (node.type === 'list') {
      for (const [n, item] of (node.children ?? []).entries()) {
        const mark = node.ordered ? `${(node.start ?? 1) + n}. ` : '- '
        lines.push([{ type: 'text', value: mark }, ...inOneLine(item.children ?? [], depth + 1)])
      }
    } else if (node.type === 'code') lines.push([{ type: 'inlineCode', value: node.value ?? '' }])
    else if (node.children && !['link', 'emphasis', 'strong', 'delete', 'linkReference'].includes(node.type)) lines.push(inOneLine(node.children, depth + 1))
    else if (lines.length === 0 || node.type === 'break') lines.push(node.type === 'break' ? [] : [node])
    else lines.at(-1)!.push(node)
  }
  const out: Md[] = []
  for (const line of lines.filter((words) => words.length > 0)) {
    if (out.length > 0) out.push({ type: 'html', value: '<br>' })
    out.push(...line.map((node) => (node.type === 'break' ? { type: 'html', value: '<br>' } : node)))
  }
  return out
}

/**
 * How some elements are written in Markdown where rehype-remark would lose them. Superscript
 * and subscript have no Markdown of their own and would become plain letters, so that x² read
 * x2: they are written as the tags. A note becomes a Markdown footnote. A table cell holding
 * more than one paragraph keeps them apart with a line break, the only one a table can hold.
 */
const MARKDOWN_HANDLERS = {
  sup: (state: ToMarkdown, node: Element): Md => {
    const note = (node.children ?? []).find(isNoteLink) as Element | undefined
    if (note) {
      const label = noteLabel(String(note.properties?.href ?? ''))
      return { type: 'footnoteReference', identifier: label, label }
    }
    return { type: 'html', value: `<sup>${htmlText(wordsOf(node))}</sup>` }
  },
  sub: (_state: ToMarkdown, node: Element): Md => ({ type: 'html', value: `<sub>${htmlText(wordsOf(node))}</sub>` }),
  a: (state: ToMarkdown, node: Element): Md | Md[] | undefined => {
    if (isBackLink(node)) return undefined
    if (isNoteLink(node)) {
      const label = noteLabel(String(node.properties?.href ?? ''))
      return { type: 'footnoteReference', identifier: label, label }
    }
    const result: Md = { type: 'link', url: String(node.properties?.href ?? ''), title: node.properties?.title ? String(node.properties.title) : null, children: state.all(node) }
    state.patch(node, result)
    return result
  },
  section: (state: ToMarkdown, node: Element): Md[] => {
    if (node.properties?.dataFootnotes === undefined) return state.toFlow(state.all(node))
    // The notes, each as a footnote, and not the heading over them.
    const notes: Md[] = []
    const pending: Tree[] = [...(node.children ?? [])]
    while (pending.length > 0) {
      const part = pending.shift()!
      if (part.type !== 'element') continue
      if (part.tagName === 'li') {
        const label = noteLabel(String((part as Element).properties?.id ?? ''))
        const children = state.toFlow(state.all(part as Element))
        // The space before the link back, now that the link is gone.
        const last = children.at(-1)?.children?.at(-1)
        if (last?.type === 'text' && typeof last.value === 'string') last.value = last.value.trimEnd()
        notes.push({ type: 'footnoteDefinition', identifier: label, label, children })
      } else if (part.tagName === 'ol' || part.tagName === 'ul') pending.unshift(...(part.children ?? []))
    }
    return notes
  },
  td: (state: ToMarkdown, node: Element): Md => cell(state, node),
  th: (state: ToMarkdown, node: Element): Md => cell(state, node),
}
/**
 * What rehype-remark does that a person would not write, or that Markdown cannot say.
 *
 * - A list whose items hold a line and a list inside it is written with a blank line between
 *   every item; it is set tight.
 * - A table with no row of headers is given an empty one, since Markdown's tables must have one;
 *   its first row is taken as the headers instead, as everyone who writes Markdown does.
 * - A heading cannot hold a line break: a heading with one would come out as a paragraph, line
 *   break and all. Word's authors type a heading and the paragraph under it as one, with a break
 *   between; the heading ends at the break, and what follows it is a paragraph.
 * - Emphasis cannot begin or end with a space: `** word**` is not bold, and the space is written
 *   as `&#x20;` to keep it so. Word puts the space inside as often as not; it is moved outside.
 *
 * Worked from the inside out, so that what is moved out of an inner mark reaches the outer one.
 */
function tidyMarkdown() {
  return (tree: Md) => {
    const all: Md[] = []
    const pending = [tree]
    while (pending.length > 0) {
      const node = pending.pop()!
      all.push(node)
      for (const kid of node.children ?? []) pending.push(kid)
    }
    for (const node of all.reverse()) {
      if (node.children) {
        marksWithoutEdges(node)
        if (node.children.some((kid) => kid.type === 'heading')) headingsWithoutBreaks(node)
      }
      if (node.type === 'list') {
        const items = node.children ?? []
        const tight = items.every((item) => {
          const parts = item.children ?? []
          return parts.filter((part) => part.type !== 'list').length <= 1 && parts.every((part) => part.type === 'paragraph' || part.type === 'list') && (parts[0]?.type ?? 'paragraph') === 'paragraph'
        })
        if (tight) {
          node.spread = false
          for (const item of items) item.spread = false
        }
      } else if (node.type === 'table') {
        const [head, next] = node.children ?? []
        const empty = (row: Md | undefined) => (row?.children ?? []).every((cell) => (cell.children ?? []).length === 0)
        if (head && next && empty(head)) node.children = node.children!.slice(1)
      }
    }
  }
}

const MARKS = new Set(['emphasis', 'strong', 'delete'])
const isText = (node: Md | undefined): node is Md & { value: string } => node?.type === 'text' && typeof node.value === 'string'

/** Spaces at the edges of a mark, moved to either side of it; a mark of nothing but space, gone. */
function marksWithoutEdges(parent: Md) {
  if (!parent.children!.some((kid) => MARKS.has(kid.type))) return
  const out: Md[] = []
  for (const kid of parent.children!) {
    if (!MARKS.has(kid.type)) {
      out.push(kid)
      continue
    }
    const inside = kid.children ?? []
    let before = ''
    let after = ''
    const first = inside[0]
    if (isText(first)) {
      before = /^\s*/.exec(first.value)![0]
      first.value = first.value.slice(before.length)
    }
    const last = inside.at(-1)
    if (isText(last)) {
      after = /\s*$/.exec(last.value)![0]
      last.value = last.value.slice(0, last.value.length - after.length)
    }
    kid.children = inside.filter((node) => !(isText(node) && node.value === ''))
    if (before) out.push({ type: 'text', value: before })
    if (kid.children.length > 0) out.push(kid)
    if (after) out.push({ type: 'text', value: after })
  }
  parent.children = out
}

/** A heading ends at its first line break, and what follows it becomes a paragraph. */
function headingsWithoutBreaks(parent: Md) {
  const out: Md[] = []
  for (const kid of parent.children!) {
    // A break inside a mark inside a heading cannot end it there: it becomes a space.
    if (kid.type === 'heading') {
      const pending = (kid.children ?? []).filter((node) => MARKS.has(node.type) || node.type === 'link')
      while (pending.length > 0) {
        const mark = pending.pop()!
        mark.children = (mark.children ?? []).map((node) => (node.type === 'break' ? { type: 'text', value: ' ' } : node))
        pending.push(...mark.children.filter((node) => MARKS.has(node.type) || node.type === 'link'))
      }
    }
    if (kid.type !== 'heading' || !(kid.children ?? []).some((node) => node.type === 'break')) {
      out.push(kid)
      continue
    }
    const lines: Md[][] = [[]]
    for (const node of kid.children ?? []) {
      if (node.type === 'break') lines.push([])
      else lines.at(-1)!.push(node)
    }
    const filled = lines.filter((line) => line.some((node) => !isText(node) || node.value.trim() !== ''))
    if (filled.length === 0) continue
    const [title, ...rest] = filled
    out.push({ ...kid, children: trimmed(title!) })
    if (rest.length > 0) {
      const words: Md[] = []
      for (const line of rest) {
        if (words.length > 0) words.push({ type: 'break' })
        words.push(...trimmed(line))
      }
      out.push({ type: 'paragraph', children: words })
    }
  }
  parent.children = out
}

/** A line without the spaces at its two ends. */
function trimmed(line: Md[]): Md[] {
  const first = line[0]
  if (isText(first)) first.value = first.value.trimStart()
  const last = line.at(-1)
  if (isText(last)) last.value = last.value.trimEnd()
  return line.filter((node) => !(isText(node) && node.value === ''))
}

function cell(state: ToMarkdown, node: Element): Md {
  const result: Md = { type: 'tableCell', children: inOneLine(state.all(node)) }
  state.patch(node, result)
  // Kept for rehype-remark, which spreads a cell across the rows and columns it spans.
  const { rowSpan, colSpan } = node.properties ?? {}
  if (rowSpan || colSpan) result.data = { ...(rowSpan ? { hastUtilToMdastTemporaryRowSpan: rowSpan } : {}), ...(colSpan ? { hastUtilToMdastTemporaryColSpan: colSpan } : {}) }
  return result
}

/** A whole page around a body that has already been cleaned. */
function page(body: string, title: string, language: string): string {
  return [
    '<!doctype html>',
    `<html lang="${language}"${RIGHT_TO_LEFT.has(language.split('-')[0]!.toLowerCase()) ? ' dir="rtl"' : ''}>`,
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${escapeText(title)}</title>`,
    '</head>',
    '<body>',
    body.trimEnd(),
    '</body>',
    '</html>',
    '',
  ].join('\n')
}

/**
 * The cleaner's rules, with one addition: a picture may be carried inside the page itself, as
 * a data: address. `onlyPictures` then drops any such address that is not a plain picture.
 */
function withPictures<T extends object>(schema: T): T {
  const protocols = (schema as { protocols?: Record<string, readonly string[]> | null }).protocols ?? {}
  return { ...schema, clobberPrefix: '', protocols: { ...protocols, src: [...(protocols.src ?? []), 'data'] } }
}
/**
 * A table inside a table's cell, as forms are built, cannot be written in Markdown, whose cells
 * hold one line. Left to rehype-remark it became its bare text, a tab between cells and a line
 * end written as `&#xA;`. It is written as one line to a row instead, its cells kept apart by
 * a bar, and the lines kept apart by the line breaks a cell can hold. Innermost first.
 */
function nestedTablesAsLines() {
  const element = (tagName: string, children: Tree[]): Tree => ({ type: 'element', tagName, properties: {}, children }) as Tree
  /** A cell's words on one line: its paragraphs run on, a line break between each. */
  const inline = (cell: Tree): Tree[] => {
    const out: Tree[] = []
    for (const child of cell.children ?? []) {
      if (child.type === 'element' && (child.tagName === 'p' || child.tagName === 'div')) {
        if (out.length > 0) out.push(element('br', []))
        out.push(...(child.children ?? []))
      } else out.push(child)
    }
    return out
  }
  const rows = (table: Tree): Tree[] => {
    const found: Tree[] = []
    for (const part of table.children ?? []) {
      if (part.tagName === 'tr') found.push(part)
      else if (part.tagName === 'thead' || part.tagName === 'tbody' || part.tagName === 'tfoot') found.push(...(part.children ?? []).filter((row) => row.tagName === 'tr'))
    }
    return found
  }
  return (tree: Tree) => {
    const nested: Array<{ parent: Tree; table: Tree }> = []
    const pending: Array<{ node: Tree; inCell: boolean }> = [{ node: tree, inCell: false }]
    while (pending.length > 0) {
      const { node, inCell } = pending.pop()!
      for (const child of node.children ?? []) {
        if (child.type !== 'element') continue
        if (child.tagName === 'table' && inCell) nested.push({ parent: node, table: child })
        pending.push({ node: child, inCell: inCell || child.tagName === 'td' || child.tagName === 'th' })
      }
    }
    for (const { parent, table } of nested.reverse()) {
      const lines = rows(table).map((row) => {
        const cells = (row.children ?? []).filter((cell) => cell.tagName === 'td' || cell.tagName === 'th')
        return element('p', cells.flatMap((cell, i) => [...(i > 0 ? [{ type: 'text', value: ' | ' }] : []), ...inline(cell)]))
      })
      parent.children = (parent.children ?? []).flatMap((child) => (child === table ? lines : [child]))
    }
  }
}

function onlyPictures() {
  return (tree: Tree) => {
    const pending = [tree]
    while (pending.length > 0) {
      const node = pending.pop()! as Tree & { properties?: Record<string, unknown> }
      const src = node.properties?.src
      if (typeof src === 'string' && /^data:/i.test(src) && !/^data:image\/(?:png|jpeg|gif|webp);base64,[a-z0-9+/=]+$/i.test(src)) {
        delete node.properties!.src
      }
      pushAll(pending, node.children)
    }
  }
}

/**
 * A "<" or ">" inside a quoted value is only a letter there, and the writer leaves it as it is.
 * A description of a picture that reads `<script>` is then harmless, and still looks like a tag
 * to anything that searches a page for tags without reading it as a browser does. So inside a
 * value each is written as its reference. The page is the writer's own: every value is in
 * double quotes, and a "<" in the words between tags has already been written as a reference.
 */
export function quietValues(html: string): string {
  let out = ''
  let from = 0
  let inTag = false
  let inValue = false
  for (let at = 0; at < html.length; at++) {
    const letter = html[at]!
    if (inValue) {
      if (letter === '"') inValue = false
      else if (letter === '<' || letter === '>') {
        out += `${html.slice(from, at)}${letter === '<' ? '&#x3C;' : '&#x3E;'}`
        from = at + 1
      }
    } else if (inTag) {
      if (letter === '"') inValue = true
      else if (letter === '>') inTag = false
    } else if (letter === '<') inTag = true
  }
  return out + html.slice(from)
}

/** A Word document or a presentation, read to a page and cleaned like any other page. */
export async function officeToHtml(document: ReadDocument, name: string): Promise<string> {
  const [{ unified }, parse, sanitize, stringify] = await Promise.all([
    import('unified'),
    import('rehype-parse'),
    import('rehype-sanitize'),
    import('rehype-stringify'),
  ])
  let heading: string | null = null
  // What was read from the document is cleaned like any other page: a link in a document can
  // be code as easily as a link on a website can.
  const body = await unified()
    .use(parse.default, { fragment: true })
    .use(limitDepth)
    .use(liftUnknown, sanitize.defaultSchema)
    .use(sanitize.default, withPictures(sanitize.defaultSchema))
    .use(onlyPictures)
    .use(() => (tree: Tree) => {
      heading = firstHeading(tree)
    })
    .use(stringify.default)
    .process(document.body)
  // One block to a line, so that the page can be read as well as opened.
  const lines = quietValues(String(body)).replace(/(<\/(?:p|h[1-6]|ul|ol|li|table|thead|tbody|tr|blockquote|section)>|<(?:ul|ol|table|thead|tbody|tr|section)>)(?=<)/g, '$1\n')
  return page(lines, document.title ?? heading ?? safeBaseName(name), document.language ?? 'en')
}

/** A page read into a tree and cleaned, with the title and the language it gives for itself. */
export async function readPage(text: string, name: string): Promise<{ tree: Tree; title: string; language: string }> {
  const [{ unified }, parse, sanitize] = await Promise.all([import('unified'), import('rehype-parse'), import('rehype-sanitize')])
  let title: string | null = null
  const processor = unified()
    .use(parse.default)
    .use(limitDepth)
    .use(() => (tree: Tree) => {
      // The page's own title, read before its head is set aside.
      const pending = [tree]
      while (pending.length > 0 && title === null) {
        const node = pending.pop()!
        if (node.type === 'element' && node.tagName === 'title') title = (node.children ?? []).map((kid) => kid.value ?? '').join('').trim() || null
        pushAll(pending, node.children)
      }
    })
    .use(withoutChrome)
    .use(liftUnknown, sanitize.defaultSchema)
    .use(sanitize.default, withPictures(sanitize.defaultSchema))
    .use(onlyPictures)
  const tree = (await processor.run(processor.parse(text))) as Tree
  // The language the page says it is in, where it says so in a form that is one.
  const stated = /<html[^>]*\slang\s*=\s*["']?([a-z]{2,3}(?:-[a-z0-9]{2,8}){0,3})["'\s>]/i.exec(text.slice(0, 4096))?.[1]
  return { tree, title: title ?? firstHeading(tree) ?? safeBaseName(name), language: stated ?? 'en' }
}

/**
 * A page cleaned and written out again with its pictures as their descriptions: what is handed
 * to a writer of plain-text markup, which has nowhere to keep a picture. Nothing that could
 * run is left in it, whatever the page was.
 */
export async function describedPage(text: string, name: string, guard?: (tree: Tree) => (written: string) => string): Promise<{ html: string; title: string; language: string; pictures: number; restore: (written: string) => string }> {
  const [{ unified }, stringify, read] = await Promise.all([import('unified'), import('rehype-stringify'), readPage(text, name)])
  let pictures = 0
  const pending = [read.tree]
  while (pending.length > 0) {
    const node = pending.pop()!
    if (!node.children) continue
    node.children = node.children.map((kid) => {
      if (kid.type !== 'element' || kid.tagName !== 'img') return kid
      pictures++
      const alt = String((kid as Tree & { properties?: Record<string, unknown> }).properties?.alt ?? '').trim()
      return { type: 'text', value: alt ? `[Picture: ${alt}]` : '' }
    })
    pushAll(pending, node.children)
  }
  const restore = guard ? guard(read.tree) : (written: string) => written
  const body = quietValues(String(unified().use(stringify.default).stringify(read.tree as never)))
  return { html: page(body, read.title, languageTag(read.language)), title: read.title, language: languageTag(read.language), pictures, restore }
}

async function htmlToDocx(text: string, name: string): Promise<Uint8Array> {
  const page = await readPage(text, name)
  return writeDocx(page.tree, page.title, page.language)
}

/**
 * Plain text → a page. Text says nothing of its structure, so each block of lines between blank
 * lines is a paragraph, its lines joined into one, and every letter is written as a letter.
 */
function textToHtml(text: string, name: string, language: string): string {
  const blocks = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n[ \t]*\r?\n|\r[ \t]*\r/)
    .map((block) => block.replace(/\s+/g, ' ').trim())
    .filter((block) => block !== '')
  return page(blocks.map((block) => `<p>${escapeText(block)}</p>`).join('\n'), safeBaseName(name), language)
}

interface TextNode {
  type: string
  tagName?: string
  value?: string
  properties?: Record<string, unknown>
  children?: TextNode[]
}

/**
 * A page → plain text: its words, with headings, paragraphs, lists and tables set out as lines,
 * and a picture as its description. Nothing of the page's markup is written.
 */
function writeText(tree: TextNode): string {
  const blocks: string[] = []
  const words = (nodes: TextNode[], depth: number, keepSpace = false): string => {
    if (depth > MAX_DEPTH) throw new Refusal(TOO_DEEP)
    let out = ''
    for (const node of nodes) {
      if (node.type === 'text') out += keepSpace ? (node.value ?? '') : (node.value ?? '').replace(/\s+/g, ' ')
      else if (node.type !== 'element') continue
      else if (node.tagName === 'br') out += '\n'
      else if (node.tagName === 'img') {
        const alt = String(node.properties?.alt ?? '').trim()
        if (alt) out += `[Picture: ${alt}]`
      } else out += words(node.children ?? [], depth + 1, keepSpace)
    }
    return out
  }
  const walk = (nodes: TextNode[], depth: number, indent: string): void => {
    if (depth > MAX_DEPTH) throw new Refusal(TOO_DEEP)
    for (const node of nodes) {
      if (node.type !== 'element') {
        const loose = node.type === 'text' ? (node.value ?? '').trim() : ''
        if (loose) blocks.push(indent + loose.replace(/\s+/g, ' '))
        continue
      }
      const tag = node.tagName ?? ''
      const kids = node.children ?? []
      if (/^h[1-6]$|^p$/.test(tag)) {
        const line = words(kids, depth + 1).trim()
        if (line) blocks.push(indent + line.replace(/\n/g, `\n${indent}`))
      } else if (tag === 'pre') blocks.push(words(kids, depth + 1, true).replace(/\n$/, ''))
      else if (tag === 'hr') blocks.push(`${indent}----`)
      else if (tag === 'blockquote') walk(kids, depth + 1, `${indent}    `)
      else if (tag === 'ul' || tag === 'ol') {
        const items = kids.filter((kid) => kid.type === 'element' && kid.tagName === 'li')
        const lines: string[] = []
        const list = (entries: TextNode[], ordered: boolean, level: number) => {
          if (level > MAX_DEPTH) throw new Refusal(TOO_DEEP)
          entries.forEach((item, n) => {
            const parts = item.children ?? []
            const own = parts.filter((part) => !(part.type === 'element' && (part.tagName === 'ul' || part.tagName === 'ol')))
            const mark = ordered ? `${n + 1}.` : '-'
            lines.push(`${indent}${'  '.repeat(level)}${mark} ${words(own, depth + 1).replace(/\s+/g, ' ').trim()}`)
            for (const inner of parts.filter((part) => part.type === 'element' && (part.tagName === 'ul' || part.tagName === 'ol'))) {
              list((inner.children ?? []).filter((kid) => kid.type === 'element' && kid.tagName === 'li'), inner.tagName === 'ol', level + 1)
            }
          })
        }
        list(items, tag === 'ol', 0)
        if (lines.length) blocks.push(lines.join('\n'))
      } else if (tag === 'table') {
        // A row to a line, its cells apart by tabs, as a spreadsheet takes text pasted into it.
        const rows: string[] = []
        const gather = (parts: TextNode[], level: number) => {
          if (level > MAX_DEPTH) return
          for (const part of parts) {
            if (part.type !== 'element') continue
            if (part.tagName === 'tr') {
              rows.push(indent + (part.children ?? []).filter((cell) => cell.type === 'element' && ['td', 'th'].includes(cell.tagName ?? '')).map((cell) => words(cell.children ?? [], depth + 1).replace(/\s+/g, ' ').trim()).join('\t'))
            } else gather(part.children ?? [], level + 1)
          }
        }
        gather(kids, 0)
        if (rows.length) blocks.push(rows.join('\n'))
      } else if (tag === 'head' || tag === 'script' || tag === 'style' || tag === 'template') continue
      else walk(kids, depth + 1, indent)
    }
  }
  walk(tree.children ?? [], 0, '')
  return blocks.join('\n\n') + '\n'
}

async function htmlToText(text: string, name: string): Promise<string> {
  const page = await readPage(text, name)
  const written = writeText(page.tree as unknown as TextNode)
  if (written.trim() === '') throw new Refusal('This file has no text in it to convert')
  return written
}

async function htmlToRtf(text: string, name: string): Promise<Uint8Array> {
  const page = await readPage(text, name)
  return writeRtf(page.tree as never, page.title, page.language)
}

async function htmlToOdt(text: string, name: string): Promise<Uint8Array> {
  const page = await readPage(text, name)
  return writeOdt(page.tree, page.title, page.language)
}

export function createMarkupEngine(): Engine {
  return {
    ...markupInfo,
    available: async () => true,
    // The parsers are scripts that arrive with the first file that needs them.
    load: async () => {},
    async convert(input: ConvertInput): Promise<ConvertOutput[]> {
      throwIfAborted(input.signal)
      if (input.blob.size > MAX_MARKUP_BYTES) throw new Refusal('This file is too large to convert as text')
      const bytes = new Uint8Array(await input.blob.arrayBuffer())
      const decode = () => {
        try {
          return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
        } catch {
          throw new Refusal('This file is not text in UTF-8, the encoding Omsett reads text in')
        }
      }
      input.onProgress(0.2)

      const pair = `${input.from.id}>${input.to.id}`
      let written: string | Uint8Array
      try {
        if (pair === 'md>html') {
          const text = decode()
          refuseDeepMarkdown(text)
          written = await markdownToHtml(text, input.name, languageTag(input.options.language))
        } else if (pair === 'html>md') {
          const mode = input.options.pictures === 'apart' || input.options.pictures === 'descriptions' ? input.options.pictures : 'inside'
          const files = new Map<string, { name: string; data: Uint8Array }>()
          const markdown = await htmlToMarkdown(decode(), mode, files)
          if (files.size > 0) {
            // The Markdown and its pictures, together, so that its links find them.
            const base = safeBaseName(input.name)
            const entries = [{ name: `${base}.md`, data: new TextEncoder().encode(markdown) }, ...files.values()]
            const zip = await writeZip(entries.map((entry) => ({ ...entry, directory: false, modified: null, executable: false })))
            throwIfAborted(input.signal)
            input.onProgress(1)
            const count = files.size === 1 ? 'Its picture is' : `Its ${files.size} pictures are`
            return [
              {
                name: `${base}.zip`,
                format: 'zip',
                blob: new Blob([zip as BlobPart], { type: 'application/zip' }),
                note: `The Markdown is in a ZIP. ${count} in the folder "images" beside it, and the Markdown links to them there.`,
              },
            ]
          }
          written = markdown
        }
        else if (pair === 'docx>html') written = await officeToHtml(await readDocx(bytes), input.name)
        else if (pair === 'doc>html') written = await officeToHtml(readDoc(bytes), input.name)
        else if (pair === 'pptx>html') written = await officeToHtml(await readPptx(bytes, { notes: input.options.speakerNotes === true }), input.name)
        else if (pair === 'ppt>html') written = await officeToHtml(readPpt(bytes, { notes: input.options.speakerNotes === true }), input.name)
        else if (pair === 'odt>html') written = await officeToHtml(await readOdt(bytes), input.name)
        else if (pair === 'odp>html') written = await officeToHtml(await readOdp(bytes, { notes: input.options.speakerNotes === true }), input.name)
        else if (pair === 'html>docx') written = await htmlToDocx(decode(), input.name)
        else if (pair === 'html>odt') written = await htmlToOdt(decode(), input.name)
        else if (pair === 'txt>html') written = textToHtml(decode(), input.name, languageTag(input.options.language))
        else if (pair === 'html>txt') written = await htmlToText(decode(), input.name)
        else if (pair === 'html>rtf') written = await htmlToRtf(decode(), input.name)
        else throw new Error(`The markup engine does not convert ${pair}`)
      } catch (error) {
        // A reader may run out of room before the depth limit is even checked. Browsers name
        // that differently: a RangeError in most, "too much recursion" in Firefox.
        const message = error instanceof Error ? `${error.name} ${error.message}` : ''
        if (error instanceof RangeError || /recursion|call stack/i.test(message)) throw new Refusal(TOO_DEEP)
        throw error
      }
      throwIfAborted(input.signal)
      if (typeof written === 'string' && (written.trim() === '' || (input.to.id === 'html' && !/<body>\n\S/.test(written)))) {
        throw new Refusal('This file has no text in it to convert')
      }
      input.onProgress(1)
      return [
        {
          name: outputName(input.name, input.to),
          format: input.to.id,
          blob: new Blob([written as BlobPart], { type: input.to.mime[0] }),
        },
      ]
    },
  }
}
