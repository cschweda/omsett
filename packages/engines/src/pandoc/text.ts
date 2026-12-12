import { Refusal } from '../util'

// Writing in marks, before Pandoc reads it: reStructuredText, LaTeX, Org, AsciiDoc, wiki text,
// DocBook, notebooks and the rest. All of it is text, and Pandoc reads all of it; what differs
// is how each can be made to cost more than it should, or to ask for what is not in the file.
//
// Three things hold for every one of them. Pandoc is run in its sandbox, where it opens no file
// but the one it was handed, so a line that says "put that other file here" finds nothing; and
// where a document does say so, the person is told that part is missing. A file nested deeper
// than any real document is refused before Pandoc starts: its readers slow sharply with depth,
// and some never come back. And nothing a file holds is run: a LaTeX document's own commands
// are not followed, because a command may be defined in terms of itself.

/**
 * Larger than this is not read. Pandoc reads these at some tens of kilobytes a second in a
 * browser, so a megabyte is most of a minute: a long report, or a short book.
 */
export const MAX_TEXT_BYTES = 1024 * 1024

const TOO_DEEP = 'This file is nested too deeply to convert'
/** A line indented further than this is inside dozens of lists. */
const DEEP_INDENT = 120
/** A few such lines may be a wide piece of quoted code. More is nesting for its own sake. */
const MAX_DEEP_LINES = 50
/** Deeper than any document nests its parts. */
const MAX_DEPTH = 64

export interface TextFormat {
  /** What Pandoc calls the format when reading it. Absent where Omsett does not read it. */
  from?: string
  /** What Pandoc calls the format when writing it. Absent where Omsett does not write it. */
  to?: string
  /** Whether a document in this format shows a title of its own, apart from its headings. */
  titled: boolean
  /** Whether the format is an outline: headings, each with the words under it, and nothing else. */
  outline?: boolean
  /** What the format is built from, which decides how its depth is counted. */
  built: 'lines' | 'tags' | 'commands' | 'notebook'
  /**
   * A way of nesting that this format's reader in particular cannot take: each doubles its
   * work with every level, so that sixteen levels never finish. True where the text goes deeper
   * than a document does.
   */
  tooDeep?: (text: string) => boolean
}

/** Tables inside tables, in wiki text: "{|" opens one and "|}" closes it. */
function tablesDeeperThan(text: string, most: number): boolean {
  let open = 0
  for (const mark of text.matchAll(/^[ \t:]*(\{\||\|\})/gm)) {
    open = mark[1] === '|}' ? Math.max(0, open - 1) : open + 1
    if (open > most) return true
  }
  return false
}

export const TEXT_FORMATS: Record<string, TextFormat> = {
  rst: { from: 'rst', to: 'rst', titled: true, built: 'lines' },
  // Without its macros: a command a document defines can be defined to call itself for ever.
  latex: { from: 'latex', to: 'latex', titled: true, built: 'commands' },
  org: { from: 'org', titled: true, built: 'lines' },
  asciidoc: { from: 'asciidoc', to: 'asciidoc', titled: true, built: 'lines' },
  mediawiki: { from: 'mediawiki', to: 'mediawiki', titled: false, built: 'lines', tooDeep: (text) => tablesDeeperThan(text, 6) },
  textile: { from: 'textile', titled: false, built: 'lines' },
  djot: { from: 'djot', to: 'djot', titled: false, built: 'lines' },
  dokuwiki: { from: 'dokuwiki', titled: false, built: 'lines' },
  jira: { from: 'jira', titled: false, built: 'lines' },
  muse: { from: 'muse', titled: true, built: 'lines' },
  man: { from: 'man', to: 'man', titled: true, built: 'lines' },
  docbook: { from: 'docbook', to: 'docbook5', titled: true, built: 'tags' },
  jats: { from: 'jats', to: 'jats', titled: true, built: 'tags' },
  opml: { from: 'opml', to: 'opml', titled: true, built: 'tags', outline: true },
  ipynb: { from: 'ipynb', to: 'ipynb', titled: false, built: 'notebook' },
  // The five above are read and not yet written: Pandoc's writers for them leave too many of a
  // page's own letters to be read as marks (the fidelity traps show which).
  creole: { from: 'creole', titled: false, built: 'lines' },
  // A quotation is a line begun with a tab, and one inside it with two.
  t2t: { from: 't2t', titled: true, built: 'lines', tooDeep: (text) => /^\t{9,}\S/m.test(text) },
  // A list item is indented three spaces for each list it is inside.
  twiki: { from: 'twiki', titled: false, built: 'lines', tooDeep: (text) => /^(?: {3}|\t){9,}(?:\*|\d+\.?|[AI]\.)[ \t]/im.test(text) },
  tikiwiki: { from: 'tikiwiki', titled: false, built: 'lines' },
  vimwiki: { from: 'vimwiki', titled: false, built: 'lines' },
  pod: { from: 'pod', titled: false, built: 'lines' },
}

/** Lines indented so far that they could only be lists inside lists inside lists. */
function refuseDeepLines(text: string): void {
  let deep = 0
  for (const line of text.split('\n')) {
    if (line.length <= DEEP_INDENT) continue
    let indent = 0
    while (indent < line.length && (line[indent] === ' ' || line[indent] === '\t')) indent += line[indent] === '\t' ? 4 : 1
    if (indent > DEEP_INDENT && ++deep > MAX_DEEP_LINES) throw new Refusal(TOO_DEEP)
  }
  // A list may also be nested by repeating its mark: "*****" is a list five deep.
  if (/^[ \t]*(?:[*#:;-]{65,}|={65,}[^=\n])/m.test(text) && /^[ \t]*[*#:;-]{65,}[ \t]+\S/m.test(text)) throw new Refusal(TOO_DEEP)
}

/** XML: tags opened and not yet closed, counted without reading the file as XML. */
function refuseDeepTags(text: string, name: string): void {
  // Shorthand a file declares for itself can stand for any amount of text, or for another file.
  if (/<!ENTITY/i.test(text)) throw new Refusal(`This ${name} file declares shorthand of its own (<!ENTITY), which Omsett does not read`)
  let open = 0
  for (const tag of text.matchAll(/<(\/?)[A-Z_][^<>]*?(\/?)>/gi)) {
    if (tag[2]) continue
    open = tag[1] ? Math.max(0, open - 1) : open + 1
    if (open > MAX_DEPTH) throw new Refusal(TOO_DEEP)
  }
}

/** LaTeX: environments begun and not yet ended, and braces opened and not yet closed. */
function refuseDeepCommands(text: string): void {
  let open = 0
  for (const mark of text.matchAll(/\\(begin|end)\s*\{/g)) {
    open = mark[1] === 'end' ? Math.max(0, open - 1) : open + 1
    if (open > MAX_DEPTH) throw new Refusal(TOO_DEEP)
  }
  let braces = 0
  for (let at = 0; at < text.length; at++) {
    const letter = text[at]
    if (letter === '\\') at++
    else if (letter === '{' && ++braces > MAX_DEPTH * 4) throw new Refusal(TOO_DEEP)
    else if (letter === '}') braces = Math.max(0, braces - 1)
  }
}

/** A notebook is JSON of one shape: a list of cells, and the number of its format's edition. */
function checkedNotebook(text: string): string {
  const not = () => new Refusal('This file is not a valid Jupyter notebook')
  let notebook: unknown
  try {
    notebook = JSON.parse(text)
  } catch {
    throw not()
  }
  if (typeof notebook !== 'object' || notebook === null || Array.isArray(notebook)) throw not()
  const { cells, nbformat } = notebook as { cells?: unknown; nbformat?: unknown }
  // Notebooks from before the fourth edition keep their cells in worksheets, which Pandoc does not read.
  if (typeof nbformat === 'number' && nbformat < 4) throw new Refusal('This notebook is in an older form of the format (before version 4). Open it in Jupyter and save it again')
  if (nbformat !== 4 || !Array.isArray(cells)) throw not()
  for (const cell of cells) {
    if (typeof cell !== 'object' || cell === null || typeof (cell as { cell_type?: unknown }).cell_type !== 'string') throw not()
  }
  return text
}

/**
 * The file as text, checked, ready for Pandoc. Refuses what is not text, what is too large,
 * and what is nested deeper than a document is.
 */
export function prepareText(format: string, name: string, bytes: Uint8Array): string {
  const spec = TEXT_FORMATS[format]
  if (!spec?.from) throw new Error(`Pandoc does not read ${format}`)
  if (bytes.length > MAX_TEXT_BYTES) throw new Refusal('This document is too long to convert in a browser: Omsett reads up to a megabyte of this kind of text')
  let text: string
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\uFEFF/, '')
  } catch {
    throw new Refusal('This file is not text in UTF-8, which is the only kind Omsett reads here. Save it as UTF-8 and try again')
  }
  // eslint-disable-next-line no-control-regex -- control characters are exactly what this finds
  if (/[\u0000-\u0008\v\u000E-\u001F]/.test(text)) throw new Refusal(`This file is not a ${name} document: it holds bytes that are not text`)
  if (text.trim() === '') throw new Refusal('This file has no text in it to convert')
  if (spec.built === 'tags') refuseDeepTags(text, name)
  else if (spec.built === 'commands') refuseDeepCommands(text)
  else if (spec.built === 'notebook') return checkedNotebook(text)
  if (spec.built !== 'tags') refuseDeepLines(text)
  if (spec.tooDeep?.(text)) throw new Refusal(TOO_DEEP)
  return format === 'latex' ? namedSigns(text) : text
}

// LaTeX's names for single signs. Pandoc's reader knows most of them; these it reads as nothing,
// so "a \textbar{} b" came out "a b" and a price lost its euro sign. Each is put as a form
// Pandoc does read, before it reads the file. Found by asking it for every name in turn; a test
// asks again, so a name it learns or forgets is noticed.
export const LATEX_SIGNS: Record<string, string> = {
  textbar: '|', textasciigrave: '\\`{}', textunderscore: '\\_', textbraceleft: '\\{', textbraceright: '\\}',
  textperiodcentered: '·', textendash: '–', textemdash: '—', textellipsis: '…', texttrademark: '™', texteuro: '€', textcent: '¢',
  textdaggerdbl: '‡', textasteriskcentered: '∗', textexclamdown: '¡', textquestiondown: '¿', textvisiblespace: '␣',
  textordfeminine: 'ª', textordmasculine: 'º', textpm: '±', texttimes: '×', textdiv: '÷', textminus: '−', textfractionsolidus: '⁄',
  textasciiacute: '´', textasciidieresis: '¨', textbardbl: '‖', textlangle: '〈', textrangle: '〉', textnumero: '№',
  textperthousand: '‰', textcompwordmark: '‌', dag: '†', ddag: '‡',
}
const SIGN = new RegExp(String.raw`\\(${Object.keys(LATEX_SIGNS).join('|')})(?![A-Za-z@])(?:\{\}|[ \t]*)`, 'g')
/** Text shown as typed, where a name is only its letters. */
const TYPED = /\\begin\{(verbatim\*?|lstlisting|Verbatim|minted|comment)\}[\s\S]*?\\end\{\1\}|\\verb\*?([^A-Za-z\s])[^\n]*?\2/g

function namedSigns(text: string): string {
  let out = ''
  let at = 0
  const signs = (stretch: string) => stretch.replace(SIGN, (_, name: string) => LATEX_SIGNS[name]!)
  for (const typed of text.matchAll(TYPED)) {
    out += signs(text.slice(at, typed.index)) + typed[0]
    at = typed.index + typed[0].length
  }
  return out + signs(text.slice(at))
}

/** Files a document asked to have put into it, which are not there to put. Style files are not content. */
export function missingParts(warnings: Array<{ type?: string; path?: string }> | undefined): number {
  return (warnings ?? []).filter((warning) => warning.type === 'CouldNotLoadIncludeFile' && !/\.(?:sty|cls|def|clo|cfg|fd|ldf|bst|tikz)$/i.test(warning.path ?? '')).length
}
