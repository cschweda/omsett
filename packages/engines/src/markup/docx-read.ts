import { readZip } from '../archive/zip'
import type { Entry } from '../archive/entries'
import { lookup, Refusal, withinTags } from '../util'

// Word documents (DOCX) → HTML. A document is a ZIP of XML: one part is the text, others say
// what its styles and lists are, where its links go, and hold its pictures. What is read is
// the structure a reader relies on: headings as headings, lists as lists, table headers as
// headers, and each picture with the description its author gave it.
//
// Nothing in a document is run or fetched. Macros and embedded objects are never opened, a
// picture that is only a link to another site is left out, and text that was deleted with
// changes tracked stays deleted.

export type Node = Record<string, unknown>

const MAX_PART_BYTES = 64 * 1024 * 1024
/** Pictures are carried inside the page. Past this much, the rest are left out. */
export const MAX_PICTURE_BYTES = 24 * 1024 * 1024
const MAX_DEPTH = 64

export const notDocument = () => new Refusal('This file is not a valid DOCX document')

export const tagOf = (node: Node) => Object.keys(node).find((key) => key !== ':@') ?? ''
export const attrs = (node: Node) => (node[':@'] ?? {}) as Record<string, string>
export const kids = (node: Node): Node[] => {
  const inner = node[tagOf(node)]
  return Array.isArray(inner) ? (inner as Node[]) : []
}
export const child = (node: Node, tag: string) => kids(node).find((kid) => tagOf(kid) === tag)
export const all = (node: Node, tag: string) => kids(node).filter((kid) => tagOf(kid) === tag)
export const value = (node: Node | undefined) => (node ? attrs(node)['@val'] : undefined)
/** A setting such as <w:b/> is on unless it says otherwise. */
export const on = (node: Node | undefined) => node !== undefined && !['0', 'false', 'off', 'none'].includes(value(node) ?? '')

export const escapeHtml = (text: string) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')

interface Piece {
  text: string
  /** The tags around it, outermost first: 'strong', 'em', 'a:https://…'. */
  marks: string[]
}

const PICTURES = lookup<string>({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' })

export interface ReadDocument {
  /** The inside of <body>. Not yet cleaned: the caller passes it through the sanitizer. */
  body: string
  title: string | null
  language: string | null
}

/** The parts of an office file (a ZIP of XML), opened one at a time as they are asked for. */
export interface OfficeFile {
  parts: Map<string, Uint8Array>
  /** The outermost tag of a part, or undefined if the part is missing or is not that. */
  root(path: string, tag: string): Node | undefined
}

/**
 * @param bytes   the file
 * @param invalid the refusal for a file that is not one of these
 * @param what    what to call it when it is too large: "document", "presentation"
 * @param namespaces where given, the namespaces the reader knows, each with the prefix the reader
 *                calls it by. Elements in them lose their prefix; attributes in them are named
 *                by that prefix, whatever prefix the file chose, so that two attributes of one
 *                name in two vocabularies (draw:display, text:display) stay two. Names in any
 *                other namespace become `foreign:…`, never taken for one of these. Without it
 *                every prefix is dropped.
 */
export async function openOffice(bytes: Uint8Array, invalid: () => Refusal, what: string, namespaces?: ReadonlyMap<string, string>): Promise<OfficeFile> {
  const tooLarge = () => new Refusal(`This ${what} is too large to convert in a browser`)
  let entries: Entry[]
  try {
    entries = await readZip(bytes)
  } catch (error) {
    if (error instanceof Refusal && /more than Omsett will handle/.test(error.message)) throw tooLarge()
    if (error instanceof Refusal && /password/.test(error.message)) throw error
    throw invalid()
  }
  const parts = new Map(entries.filter((entry) => !entry.directory).map((entry) => [entry.name.toLowerCase(), entry.data]))
  const { XMLParser } = await import('fast-xml-parser')
  const parser = new XMLParser({
    preserveOrder: true,
    ignoreAttributes: false,
    attributeNamePrefix: '@',
    removeNSPrefix: namespaces === undefined,
    parseTagValue: false,
    parseAttributeValue: false,
    trimValues: false,
    ignoreDeclaration: true,
    ignorePiTags: true,
  })
  const open = (path: string): Node[] => {
    const data = parts.get(path.toLowerCase())
    if (!data) return []
    if (data.length > MAX_PART_BYTES) throw tooLarge()
    const source = new TextDecoder('utf-8').decode(data)
    // An office file's XML never declares a document type. One that does is defining shorthand
    // of its own, which is how a small file is made to expand into a vast one.
    if (/<!DOCTYPE/i.test(source)) throw invalid()
    // Counted before it is read: an empty tag costs as much to read as a full one.
    if (!withinTags(source)) throw tooLarge()
    let tree: Node[]
    try {
      tree = parser.parse(source) as Node[]
    } catch {
      // The parser has limits of its own (how deep tags may nest, for one) and says so by throwing.
      throw invalid()
    }
    if (namespaces) resolve(tree, namespaces)
    return tree
  }
  return { parts, root: (path, tag) => open(path).find((node) => tagOf(node) === tag) }
}

/**
 * Name every element and attribute by its namespace, as the file declares it, in place: a known
 * namespace's elements lose their prefix and its attributes take the reader's own; any other's
 * become `foreign:local`. Done without recursion, so a deep tree costs no stack.
 */
export function resolve(tree: Node[], known: ReadonlyMap<string, string>): void {
  const stack: Array<{ nodes: Node[]; scope: Map<string, string> }> = [{ nodes: tree, scope: new Map([['xml', 'http://www.w3.org/XML/1998/namespace']]) }]
  const named = (name: string, scope: Map<string, string>, element: boolean): string => {
    const colon = name.indexOf(':')
    const prefix = colon < 0 ? '' : name.slice(0, colon)
    const local = colon < 0 ? name : name.slice(colon + 1)
    // An attribute without a prefix is in no namespace, and an element without one in the default.
    if (prefix === '' && !element) return local
    const uri = scope.get(prefix)
    const ours = uri === undefined ? undefined : known.get(uri)
    if (ours === undefined) return `foreign:${local}`
    return element ? local : `${ours}:${local}`
  }
  while (stack.length) {
    const { nodes, scope: outer } = stack.pop()!
    for (const [index, node] of nodes.entries()) {
      const tag = tagOf(node)
      if (tag === '#text' || tag === '') continue
      const old = (node[':@'] ?? {}) as Record<string, string>
      let scope = outer
      for (const [key, value] of Object.entries(old)) {
        if (key === '@xmlns' || key.startsWith('@xmlns:')) {
          if (scope === outer) scope = new Map(outer)
          scope.set(key === '@xmlns' ? '' : key.slice(7), value)
        }
      }
      const attributes: Record<string, string> = {}
      for (const [key, value] of Object.entries(old)) {
        if (key === '@xmlns' || key.startsWith('@xmlns:')) continue
        attributes[`@${named(key.slice(1), scope, false)}`] = value
      }
      const inner = node[tag]
      const renamed: Node = { [named(tag, scope, true)]: inner }
      if (node[':@'] !== undefined) renamed[':@'] = attributes
      nodes[index] = renamed
      if (Array.isArray(inner)) stack.push({ nodes: inner as Node[], scope })
    }
  }
}

/** The first bytes of each kind of picture carried. A part named for one that does not begin so is not one. */
const SIGNATURES: Record<string, number[][]> = {
  'image/png': [[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]],
  'image/jpeg': [[0xFF, 0xD8, 0xFF]],
  'image/gif': [[0x47, 0x49, 0x46, 0x38]],
  'image/webp': [[0x52, 0x49, 0x46, 0x46]],
}
export const isA = (type: string, data: Uint8Array) => (SIGNATURES[type] ?? []).some((start) => start.every((byte, i) => data[i] === byte))

/**
 * A picture held inside the file, as an address that carries it; null if it is not one Omsett
 * carries. A part is believed to be a picture only when its bytes say so, not its name.
 */
export function pictureAddress(parts: Map<string, Uint8Array>, path: string, budget: { left: number }): string | null {
  const data = parts.get(path.toLowerCase())
  const type = PICTURES[path.slice(path.lastIndexOf('.') + 1).toLowerCase()]
  if (!data || !type || data.length > budget.left || !isA(type, data)) return null
  budget.left -= data.length
  let binary = ''
  for (let i = 0; i < data.length; i += 0x8000) binary += String.fromCodePoint(...data.subarray(i, i + 0x8000))
  return `data:${type};base64,${btoa(binary)}`
}

export async function readDocx(bytes: Uint8Array): Promise<ReadDocument> {
  const { parts, root } = await openOffice(bytes, notDocument, 'document')

  const document = root('word/document.xml', 'document')
  const body = document && child(document, 'body')
  if (!body) throw notDocument()

  // Where each link and picture named in the text really is.
  const links = new Map<string, { target: string; external: boolean }>()
  for (const link of all(root('word/_rels/document.xml.rels', 'Relationships') ?? {}, 'Relationship')) {
    const a = attrs(link)
    if (a['@Id']) links.set(a['@Id'], { target: a['@Target'] ?? '', external: a['@TargetMode'] === 'External' })
  }

  const stylesRoot = root('word/styles.xml', 'styles')
  // Every style, by its id: what it is called, what it is based on, and what it sets. A style
  // takes what it does not say from the style it is based on, so a question about a style is
  // asked of it and then of each style under it, no further than a chain of 32.
  const styles = new Map<string, { name: string; basedOn: string | undefined; rPr: Node | undefined; pPr: Node | undefined }>()
  for (const style of all(stylesRoot ?? {}, 'style')) {
    const id = attrs(style)['@styleId']
    if (id) styles.set(id, { name: (value(child(style, 'name')) ?? '').toLowerCase(), basedOn: value(child(style, 'basedOn')), rPr: child(style, 'rPr'), pPr: child(style, 'pPr') })
  }
  /** The first answer a style or one under it gives, or undefined if none gives one. */
  function fromStyles<T>(id: string | undefined, ask: (style: { name: string; rPr: Node | undefined; pPr: Node | undefined }) => T | undefined): T | undefined {
    for (let hops = 0; id !== undefined && hops < 32; hops++) {
      const style = styles.get(id)
      if (!style) return undefined
      const answer = ask(style)
      if (answer !== undefined) return answer
      id = style.basedOn
    }
    return undefined
  }

  const vanishOf = (props: Node | undefined) => {
    const setting = props && child(props, 'vanish')
    return setting ? on(setting) : undefined
  }
  /** Whether a style hides its text: true, false, or undefined where it and its line say nothing. */
  const hiddenBy = (id: string | undefined): boolean | undefined => fromStyles(id, (style) => vanishOf(style.rPr))
  // What the document says of all its text, where nothing nearer says otherwise.
  const defaultRun = child(child(child(stylesRoot ?? {}, 'docDefaults') ?? {}, 'rPrDefault') ?? {}, 'rPr')
  const hiddenByDefault = vanishOf(defaultRun) ?? false

  /**
   * The level of heading a paragraph is, or 0 if it is not one. A paragraph says so itself by
   * the outline level it sets; else its style, or one under it, by its name ("heading 2") or
   * its outline level, whatever language Word named it in. Level 9 is body text. A table of
   * contents' styles are not headings, though Word bases its own on Heading 1.
   */
  const headingOf = (id: string | undefined, props?: Node): number => {
    const level = (outline: string | undefined) => (outline === undefined || !/^\d$/.test(outline) ? undefined : outline === '9' ? 0 : Math.min(6, Number(outline) + 1))
    const own = level(value(child(props ?? {}, 'outlineLvl')))
    if (own !== undefined) return own
    if (!id) return 0
    const found = fromStyles(id, (style) => {
      if (/^toc\b/.test(style.name)) return 0
      const named = /^heading ([1-9])$/.exec(style.name)
      if (named) return Math.min(6, Number(named[1]))
      if (style.name === 'title') return 1
      return level(value(child(style.pPr ?? {}, 'outlineLvl')))
    })
    // Documents made without a styles part still name their headings the usual way.
    return found ?? (/^heading[1-6]$/i.test(id) ? Number(id.at(-1)) : /^title$/i.test(id) ? 1 : 0)
  }
  const QUOTE = /^(?:quote|intense quote|block text)$/
  const isQuote = (id: string | undefined) => fromStyles(id, (style) => (QUOTE.test(style.name) ? true : undefined)) === true
  // Paragraphs and runs that are code, by the names Word, LibreOffice and Pandoc give their styles.
  const CODE_PARAGRAPH = /^(?:source code|code|code block|html preformatted|plain text|preformatted text|macro text)$/
  const CODE_RUN = /^(?:verbatim char|html code|html keyboard|html sample|html typewriter|source code char|source text|code char|inline code|code)$/
  const isCodeParagraph = (id: string | undefined) => fromStyles(id, (style) => (CODE_PARAGRAPH.test(style.name) ? true : undefined)) === true
  const isCodeRun = (id: string | undefined) => fromStyles(id, (style) => (CODE_RUN.test(style.name) ? true : undefined)) === true
  // A run set in a fixed-width typeface is code, unless the whole document is set in one.
  const MONOSPACE = /^(?:courier|courier new|consolas|menlo|monaco|lucida console|lucida sans typewriter|andale mono|source code pro|fira code|fira mono|cascadia code|cascadia mono|jetbrains mono|roboto mono|dejavu sans mono|liberation mono|sf mono|ibm plex mono|ubuntu mono|noto sans mono)$/i
  const fontOf = (props: Node | undefined) => {
    const fonts = props && child(props, 'rFonts')
    return fonts ? (attrs(fonts)['@ascii'] ?? attrs(fonts)['@hAnsi']) : undefined
  }
  const bodyFont = fontOf(styles.get('Normal')?.rPr) ?? fontOf(defaultRun)
  const monospaceBody = bodyFont !== undefined && MONOSPACE.test(bodyFont)
  /** A setting of a run, said on the run or by its character style or one under it. */
  const runSetting = (props: Node, tag: string): Node | undefined => child(props, tag) ?? fromStyles(value(child(props, 'rStyle')), (style) => child(style.rPr ?? {}, tag))

  // Which lists are numbered and which are bulleted, level by level, and where each level's
  // count starts. A list (num) is an instance of a pattern (abstractNum); instances of one
  // pattern share a count, as in Word, unless an instance says it starts again.
  const numbering = root('word/numbering.xml', 'numbering')
  const patterns = new Map<string, { formats: Map<number, string>; starts: Map<number, number> }>()
  const count = (text: string | undefined) => (text !== undefined && /^\d{1,6}$/.test(text) ? Number(text) : undefined)
  for (const abstract of all(numbering ?? {}, 'abstractNum')) {
    const formats = new Map<number, string>()
    const starts = new Map<number, number>()
    for (const level of all(abstract, 'lvl')) {
      const at = count(attrs(level)['@ilvl']) ?? 0
      formats.set(at, value(child(level, 'numFmt')) ?? 'decimal')
      const start = count(value(child(level, 'start')))
      if (start !== undefined) starts.set(at, start)
    }
    patterns.set(attrs(abstract)['@abstractNumId'] ?? '', { formats, starts })
  }
  const lists = new Map<string, { pattern: string; restarts: Map<number, number> }>()
  for (const num of all(numbering ?? {}, 'num')) {
    const pattern = value(child(num, 'abstractNumId')) ?? ''
    if (!patterns.has(pattern)) continue
    const restarts = new Map<number, number>()
    for (const override of all(num, 'lvlOverride')) {
      const start = count(value(child(override, 'startOverride')))
      if (start !== undefined) restarts.set(count(attrs(override)['@ilvl']) ?? 0, start)
    }
    lists.set(attrs(num)['@numId'] ?? '', { pattern, restarts })
  }
  // A paragraph may name a list the file does not define: Word, tidying its lists, can drop the
  // definitions and keep the paragraphs' references. Word still draws such paragraphs as a list,
  // numbered 1., 2., 3. at every level and counted for each list apart, and so are they here.
  const undefinedList = (id: string) => {
    const pattern = `undefined:${id}`
    patterns.set(pattern, { formats: new Map(Array.from({ length: 9 }, (_, at) => [at, 'decimal'])), starts: new Map() })
    lists.set(id, { pattern, restarts: new Map() })
  }
  /** Each pattern's count so far, level by level; and the lists that have started again already. */
  const counts = new Map<string, number[]>()
  const restarted = new Set<string>()
  /** The list and level a paragraph is in, said by the paragraph or by its style. */
  const listOf = (props: Node, style: string | undefined): { id: string; level: number } | undefined => {
    const own = child(props, 'numPr')
    const inherited = fromStyles(style, (s) => child(s.pPr ?? {}, 'numPr'))
    const id = value(child(own ?? {}, 'numId')) ?? value(child(inherited ?? {}, 'numId'))
    if (!id || id === '0' || count(id) === undefined) return undefined
    if (!lists.has(id)) undefinedList(id)
    const level = count(value(child(own ?? {}, 'ilvl')) ?? value(child(inherited ?? {}, 'ilvl'))) ?? 0
    return { id, level: Math.min(8, level) }
  }
  /** The kind of list an item is in, and its number: counted here, item by item, in order. */
  const itemOf = (id: string, level: number): { kind: 'ul' | 'ol'; number: number } => {
    const list = lists.get(id)!
    const pattern = patterns.get(list.pattern)!
    let counted = counts.get(list.pattern) ?? []
    if (list.restarts.size > 0 && !restarted.has(id)) {
      restarted.add(id)
      counted = []
      for (const [at, start] of list.restarts) counted[at] = start - 1
    }
    const number = (counted[level] ?? (pattern.starts.get(level) ?? 1) - 1) + 1
    counted = counted.slice(0, level)
    counted[level] = number
    counts.set(list.pattern, counted)
    return { kind: (pattern.formats.get(level) ?? 'bullet') === 'bullet' ? 'ul' : 'ol', number }
  }

  const budget = { left: MAX_PICTURE_BYTES }
  function picture(drawing: Node): string {
    // The description is on the drawing; the picture itself is named some way inside it. What
    // is inside a text box is the box's own, and is read as text.
    let alt = ''
    let embed: string | undefined
    const pending: Array<[Node, number]> = [[drawing, 0]]
    while (pending.length > 0) {
      const [node, depth] = pending.pop()!
      if (depth > MAX_DEPTH) break
      const tag = tagOf(node)
      if (tag === 'txbxContent') continue
      if (tag === 'docPr') alt = attrs(node)['@descr'] ?? attrs(node)['@title'] ?? alt
      if (tag === 'blip') embed = attrs(node)['@embed'] ?? embed
      for (const kid of kids(node)) pending.push([kid, depth + 1])
    }
    const link = embed ? links.get(embed) : undefined
    // A picture kept on another site would have to be fetched. It is not; its description stays.
    const path = link && !link.external && !link.target.includes('..') ? `word/${link.target.replace(/^\/?(?:word\/)?/, '')}` : null
    const address = path ? pictureAddress(parts, path, budget) : null
    if (!address) return alt ? `[Picture: ${escapeHtml(alt)}]` : ''
    return `<img src="${address}" alt="${escapeHtml(alt)}">`
  }

  /** The text boxes inside a drawing, outermost only: a box inside a box is read with its box. */
  function textBoxes(drawing: Node): Node[] {
    const found: Node[] = []
    const pending: Array<[Node, number]> = [[drawing, 0]]
    while (pending.length > 0) {
      const [node, depth] = pending.pop()!
      if (depth > MAX_DEPTH) break
      if (tagOf(node) === 'txbxContent') found.unshift(node)
      else for (const kid of kids(node)) pending.push([kid, depth + 1])
    }
    return found
  }
  /**
   * Whether a drawing is hidden: Word marks a shape hidden on its properties (`docPr`, `cNvPr`),
   * an older shape by its style. A hidden shape, picture or text box, is not part of what the
   * document shows, and nothing in it is carried. A box inside the drawing is asked of its own.
   */
  function hiddenShape(drawing: Node): boolean {
    const pending: Array<[Node, number]> = [[drawing, 0]]
    while (pending.length > 0) {
      const [node, depth] = pending.pop()!
      if (depth > MAX_DEPTH) return true
      const tag = tagOf(node)
      if (tag === 'txbxContent') continue
      const a = attrs(node)
      if ((tag === 'docPr' || tag === 'cNvPr') && /^(?:1|true|on)$/i.test(a['@hidden'] ?? '')) return true
      if (/(?:^|;)\s*(?:visibility\s*:\s*hidden|display\s*:\s*none)\s*(?:;|$)/i.test(a['@style'] ?? '')) return true
      for (const kid of kids(node)) pending.push([kid, depth + 1])
    }
    return false
  }
  /** Text boxes met in the paragraph being read, written after it: a box holds paragraphs of its own. */
  const boxes: Node[] = []

  // Footnotes and endnotes, by their ids. Separators and notices are Word's, not the author's.
  const notesIn = (path: string, outer: string, tag: string) => {
    const found = new Map<string, Node>()
    for (const note of all(root(path, outer) ?? {}, tag)) {
      const a = attrs(note)
      if (a['@id'] !== undefined && (a['@type'] === undefined || a['@type'] === 'normal')) found.set(a['@id'], note)
    }
    return found
  }
  const footnotes = notesIn('word/footnotes.xml', 'footnotes', 'footnote')
  const endnotes = notesIn('word/endnotes.xml', 'endnotes', 'endnote')
  /** The notes referred to, in the order they are met: footnotes and endnotes counted as one. */
  const notes: Node[] = []
  const numbered = new Map<Node, number>()
  const MAX_NOTES = 10_000

  // Fields. A field is an instruction and, after it, the result Word last worked out. Some
  // fields show nothing at all: SET and ASK keep a value for later, and others are notes to
  // Word itself. Their "result" is in the file all the same, and is no part of what the
  // document says. A table of contents is a result too: the headings again, with the page
  // numbers they had when Word last counted. The fields that are open, innermost last.
  const SILENT = /^\s*(?:SET|ASK|PRIVATE|ADDIN|RD|TC|XE|TA|TOC|NEXT|NEXTIF|SKIPIF|DATA)\b/i
  const fields: Array<{ instruction: string; result: boolean; href: string | null }> = []
  const insideSilentField = () => fields.some((field) => !field.result || SILENT.test(field.instruction))
  /** Where a HYPERLINK field goes, if it goes to a web or mail address or to a place in the document. */
  const fieldLink = (instruction: string): string | null => {
    const field = /^\s*HYPERLINK\b(.*)$/is.exec(instruction)
    if (!field) return null
    const rest = field[1]!
    const address = /^\s*(?:"([^"]*)"|([^\s"\\]\S*))/.exec(rest)
    const place = /\\l\s+"([^"]*)"/i.exec(rest)
    const target = (address?.[1] ?? address?.[2] ?? '').trim() + (place ? `#${place[1]}` : '')
    return /^(?:https?:|mailto:|#)/i.test(target) ? target : null
  }
  const MAX_INSTRUCTION = 2048
  const isTableOfContents = (sdt: Node) => /^table of contents$/i.test(value(child(child(child(sdt, 'sdtPr') ?? {}, 'docPartObj') ?? {}, 'docPartGallery')) ?? '')

  /**
   * The text of a paragraph, as pieces that each know what is around them.
   * @param hidden whether the paragraph's style hides its text, where a run does not say
   */
  function pieces(nodes: Node[], marks: string[], depth: number, out: Array<Piece | string>, hidden: boolean): void {
    if (depth > MAX_DEPTH) throw notDocument()
    for (const node of nodes) {
      const tag = tagOf(node)
      if (tag === 'r') {
        const props = child(node, 'rPr') ?? {}
        for (const part of kids(node)) {
          const kind = tagOf(part)
          if (kind === 'fldChar') {
            const type = attrs(part)['@fldCharType']
            if (type === 'begin' && fields.length < MAX_DEPTH) fields.push({ instruction: '', result: false, href: null })
            else if (type === 'separate' && fields.length > 0) {
              const field = fields.at(-1)!
              field.result = true
              field.href = fieldLink(field.instruction)
            } else if (type === 'end') fields.pop()
          } else if (kind === 'instrText' && fields.length > 0 && !fields.at(-1)!.result && fields.at(-1)!.instruction.length < MAX_INSTRUCTION) {
            fields.at(-1)!.instruction += kids(part).map((t) => String(t['#text'] ?? '')).join('')
          }
        }
        // The instruction of a field, and the result of one that shows nothing, are not text.
        if (insideSilentField()) continue
        // Text marked as hidden is not shown in Word and is not shown here: marked on the run
        // itself, or by the run's style, or by the paragraph's, or for the whole document.
        if (vanishOf(props) ?? hiddenBy(value(child(props, 'rStyle'))) ?? hidden) continue
        const own = [...marks]
        const linked = fields.findLast((field) => field.href !== null)?.href
        if (linked && !own.some((mark) => mark.startsWith('a:'))) own.push(`a:${linked}`)
        if (on(runSetting(props, 'b'))) own.push('strong')
        if (on(runSetting(props, 'i'))) own.push('em')
        if (on(runSetting(props, 'strike')) || on(runSetting(props, 'dstrike'))) own.push('del')
        const raised = value(runSetting(props, 'vertAlign'))
        if (raised === 'superscript') own.push('sup')
        if (raised === 'subscript') own.push('sub')
        const font = fontOf(props)
        if (isCodeRun(value(child(props, 'rStyle'))) || (!monospaceBody && font !== undefined && MONOSPACE.test(font))) own.push('code')
        const drawn = (part: Node) => {
          if (hiddenShape(part)) return
          out.push(picture(part))
          boxes.push(...textBoxes(part))
        }
        for (const part of kids(node)) {
          const kind = tagOf(part)
          if (kind === 't') out.push({ text: kids(part).map((t) => String(t['#text'] ?? '')).join(''), marks: own })
          else if (kind === 'tab') out.push({ text: '\t', marks: own })
          else if (kind === 'br' || kind === 'cr') out.push('<br>')
          else if (kind === 'noBreakHyphen') out.push({ text: '-', marks: own })
          else if (kind === 'drawing' || kind === 'pict') drawn(part)
          else if (kind === 'AlternateContent') {
            // The same thing said two ways, for newer and older readers: the first is read.
            const chosen = child(part, 'Choice') ?? child(part, 'Fallback')
            for (const inner of kids(chosen ?? {})) if (['drawing', 'pict'].includes(tagOf(inner))) drawn(inner)
          } else if ((kind === 'footnoteReference' || kind === 'endnoteReference') && notes.length < MAX_NOTES) {
            const note = (kind === 'footnoteReference' ? footnotes : endnotes).get(attrs(part)['@id'] ?? '')
            if (note) {
              // A note referred to again keeps its number: it is written once, however often it is named.
              const n = numbered.get(note) ?? notes.push(note)
              numbered.set(note, n)
              out.push(`<sup><a href="#fn-${n}" id="fnref-${n}" data-footnote-ref>${n}</a></sup>`)
            }
          }
          // Deleted text (delText), field instructions (instrText), a note's own number
          // (footnoteRef) and references to comments are not part of what the document says.
        }
      } else if (tag === 'hyperlink') {
        const a = attrs(node)
        const target = a['@id'] ? links.get(a['@id']) : undefined
        const href = target?.external ? target.target : a['@anchor'] ? `#${a['@anchor']}` : null
        pieces(kids(node), href ? [...marks, `a:${href}`] : marks, depth + 1, out, hidden)
      } else if (tag === 'fldSimple') {
        // A field written in one piece. One that shows nothing has nothing to carry.
        const instruction = attrs(node)['@instr'] ?? ''
        const href = fieldLink(instruction)
        if (!SILENT.test(instruction)) pieces(kids(node), href ? [...marks, `a:${href}`] : marks, depth + 1, out, hidden)
      } else if (tag === 'sdt') {
        if (!isTableOfContents(node)) pieces(kids(child(node, 'sdtContent') ?? {}), marks, depth + 1, out, hidden)
      } else if (['ins', 'moveTo', 'smartTag', 'customXml', 'dir', 'bdo'].includes(tag)) {
        // Text added or moved here with changes tracked is part of the document; so is text
        // wrapped in a tag, a direction or custom XML.
        pieces(kids(node), marks, depth + 1, out, hidden)
      }
      // <w:del>, <w:moveFrom> and everything else is passed over.
    }
  }

  /** Pieces → HTML, with neighbours that share a mark sharing its tag. */
  function inline(nodes: Node[], hidden: boolean, skip: (mark: string) => boolean = () => false): string {
    const found: Array<Piece | string> = []
    pieces(nodes, [], 0, found, hidden)
    let html = ''
    let open: string[] = []
    const close = (keep: number) => {
      while (open.length > keep) html += `</${open.pop()!.split(':')[0]}>`
    }
    for (const piece of found) {
      const marks = typeof piece === 'string' ? [] : piece.marks.filter((mark) => !skip(mark))
      let same = 0
      while (same < open.length && same < marks.length && open[same] === marks[same]) same++
      close(same)
      for (const mark of marks.slice(same)) {
        html += mark.startsWith('a:') ? `<a href="${escapeHtml(mark.slice(2))}">` : `<${mark}>`
        open = [...open, mark]
      }
      html += typeof piece === 'string' ? piece : escapeHtml(piece.text)
    }
    close(0)
    return html
  }

  /** A paragraph's words as they are, for code: no marks, a line break as a line break. */
  function plain(nodes: Node[], hidden: boolean): string {
    const found: Array<Piece | string> = []
    pieces(nodes, [], 0, found, hidden)
    return found.map((piece) => (typeof piece !== 'string' ? piece.text : piece === '<br>' ? '\n' : '')).join('')
  }

  function table(node: Node, depth: number): string {
    // A row deleted with changes tracked, or marked hidden, is not in the table as it is read.
    const gone = (props: Node | undefined) => props !== undefined && (child(props, 'del') !== undefined || on(child(props, 'hidden')))
    const rows = all(node, 'tr').filter((row) => !gone(child(row, 'trPr'))).map((row) => {
      // Word marks a row that repeats at the top of each page: that is a row of headers.
      const header = on(child(child(row, 'trPr') ?? {}, 'tblHeader'))
      // A cell deleted with changes tracked goes the same way.
      const cells = all(row, 'tc').filter((cell) => child(child(cell, 'tcPr') ?? {}, 'cellDel') === undefined).map((cell) => {
        const span = value(child(child(cell, 'tcPr') ?? {}, 'gridSpan'))
        const wide = span && /^[1-9]\d?$/.test(span) && span !== '1' ? ` colspan="${span}"` : ''
        return `<${header ? 'th' : 'td'}${wide}>${blocks(kids(cell), depth + 1, true)}</${header ? 'th' : 'td'}>`
      })
      return { header, html: `<tr>${cells.join('')}</tr>` }
    })
    const head = rows.filter((row) => row.header).map((row) => row.html)
    const rest = rows.filter((row) => !row.header).map((row) => row.html)
    return `<table>${head.length ? `<thead>${head.join('')}</thead>` : ''}<tbody>${rest.join('')}</tbody></table>`
  }

  /** Paragraphs and tables → HTML. `tight`: inside a table cell, one paragraph needs no <p>. */
  function blocks(nodes: Node[], depth: number, tight = false): string {
    if (depth > MAX_DEPTH) throw notDocument()
    let html = ''
    // The lists that are open, innermost last, each with the kind it is.
    const open: string[] = []
    /** Which list each open level belongs to: a different list at the same level is a new one. */
    const openIds: string[] = []
    const closeTo = (level: number) => {
      while (open.length > level) {
        html += `</li></${open.pop()}>`
        openIds.pop()
      }
    }
    // Lines of code waiting to be written as one block.
    let code: string[] = []
    const endCode = () => {
      if (code.length > 0) html += `<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`
      code = []
    }
    /** The text boxes the paragraph just read held, written after it. */
    const boxed = () => {
      for (const box of boxes.splice(0)) html += blocks(kids(box), depth + 1)
    }
    const paragraphs = nodes.filter((node) => ['p', 'tbl', 'sdt', 'customXml'].includes(tagOf(node)))
    for (const node of paragraphs) {
      const tag = tagOf(node)
      if (tag === 'sdt' || tag === 'customXml') {
        closeTo(0)
        endCode()
        if (tag === 'customXml') html += blocks(kids(node), depth + 1, tight)
        else if (!isTableOfContents(node)) html += blocks(kids(child(node, 'sdtContent') ?? {}), depth + 1, tight)
        continue
      }
      if (tag === 'tbl') {
        closeTo(0)
        endCode()
        html += table(node, depth)
        continue
      }
      const props = child(node, 'pPr') ?? {}
      const style = value(child(props, 'pStyle'))
      const hidden = hiddenBy(style) ?? hiddenByDefault
      if (isCodeParagraph(style)) {
        closeTo(0)
        code.push(plain(kids(node), hidden))
        if (boxes.length > 0) {
          endCode()
          boxed()
        }
        continue
      }
      endCode()
      const heading = headingOf(style, props)
      // A heading's own style does not make its words bold: the heading says so already.
      const content = inline(kids(node), hidden, heading ? (mark) => mark === 'strong' : undefined)
      const list = heading ? undefined : listOf(props, style)
      // An item with nothing left to show, its words all hidden, is not written: an empty bullet
      // says nothing, and what the author hid is not carried, the bullet included.
      if (list && boxes.length === 0 && content.replace(/<(?!img\b)[^>]*>/g, '').trim() === '') continue
      if (list) {
        const { level } = list
        const { kind, number } = itemOf(list.id, level)
        if (open.length > level + 1) closeTo(level + 1)
        if (open.length === level + 1 && (open[level] !== kind || openIds[level] !== list.id)) closeTo(level)
        if (open.length === level + 1) html += '</li>'
        while (open.length < level + 1) {
          const innermost = open.length === level
          html += kind === 'ol' && innermost && number !== 1 ? `<ol start="${number}">` : `<${innermost ? kind : 'ul'}>`
          open.push(innermost ? kind : 'ul')
          openIds.push(innermost ? list.id : '')
          if (open.length < level + 1) html += '<li>'
        }
        html += `<li>${content}`
        boxed()
        continue
      }
      // An empty paragraph is spacing, not content, and does not end a list: Word's authors put
      // one between items.
      if (content.trim() !== '') {
        closeTo(0)
        if (heading) html += `<h${heading}>${content}</h${heading}>`
        else if (isQuote(style)) html += `<blockquote><p>${content}</p></blockquote>`
        else html += tight && paragraphs.length === 1 ? content : `<p>${content}</p>`
      }
      boxed()
    }
    closeTo(0)
    endCode()
    return html
  }

  let written = blocks(kids(body), 0)
  if (written.replace(/<[^>]*>/g, '').trim() === '' && !written.includes('<img')) {
    throw new Refusal('This document has no text in it to convert')
  }
  // The notes, after everything else, as a list each entry of which links back to where it was
  // referred to. A note may refer to another; that one is added to the end of the list.
  if (notes.length > 0) {
    const items: string[] = []
    for (let n = 1; n <= notes.length; n++) {
      const back = ` <a href="#fnref-${n}" data-footnote-backref>↩</a>`
      const inside = blocks(kids(notes[n - 1]!), 1)
      items.push(`<li id="fn-${n}">${inside.endsWith('</p>') ? `${inside.slice(0, -4)}${back}</p>` : `${inside}<p>${back}</p>`}</li>`)
    }
    written += `<section data-footnotes class="footnotes"><h2 id="footnote-label" class="sr-only">Notes</h2><ol>${items.join('')}</ol></section>`
  }

  // What the document calls itself, and the language it says it is written in.
  const core = root('docprops/core.xml', 'coreProperties')
  const title = core ? kids(child(core, 'title') ?? {}).map((t) => String(t['#text'] ?? '')).join('').trim() : ''
  const language = value(child(defaultRun ?? {}, 'lang'))
  return {
    body: written,
    title: title || null,
    language: language && /^[a-z]{2,3}(?:-[a-z0-9]{2,8}){0,3}$/i.test(language) ? language : null,
  }
}
