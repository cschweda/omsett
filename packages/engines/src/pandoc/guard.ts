// Words that look like marks. A page says "[[double brackets]]" and means the brackets; written
// into wiki text as they are, they are a link. Pandoc's writers guard some of these and miss
// others (fixtures/_fidelity/page-full-of-marks.html finds them), so Omsett guards them itself,
// before Pandoc sees the page and without depending on what any writer happens to escape.
//
// Each stretch of letters that a format would read as a mark is taken out of the page and a
// single stand-in put in its place: a character from the range Unicode keeps for private use,
// which no writer treats as anything. Pandoc writes the page; the stand-ins are then replaced by
// the same letters written the way the format writes them when they are to be read as
// themselves. Code is left alone: every format already writes that as typed.

type Marks = Array<[RegExp, (found: string) => string]>

export interface Guard {
  /** What means something wherever it stands in a sentence, and how it is written to mean only itself. */
  anywhere?: Marks
  /** The same, for what means something only where a paragraph, an item, a cell or a line begins. The first that matches is used. */
  first?: Marks
  /** Whether words set as code in a sentence are guarded too; a block shown as typed never is. */
  code?: boolean
  /** A last pass over what Pandoc wrote, for what it writes in a way its own reader does not read. */
  finish?: (written: string) => string
}

interface Node {
  type: string
  tagName?: string
  value?: string
  children?: Node[]
}

const FIRST_PRIVATE = 0xE000
const LAST_PRIVATE = 0xF8FF
// eslint-disable-next-line regexp/no-obscure-range -- the range Unicode keeps for private use, which is the point
const PRIVATE = /[-]/g
/** Where words are shown as typed, and nothing in them is a mark. */
const AS_TYPED = new Set(['pre', 'code', 'kbd', 'samp', 'tt'])
/** What starts a new line of its own, so that its first words are the first on a line. */
const BLOCKS = new Set(['p', 'li', 'td', 'th', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'dd', 'dt', 'blockquote', 'div', 'section', 'article', 'body', 'caption', 'figcaption', 'br'])

const nowiki = (found: string) => `<nowiki>${found}</nowiki>`
/** The letter by its number, which every reader of AsciiDoc and HTML shows as the letter and never reads as a mark. */
const byNumber = (found: string) => [...found].map((letter) => `&#${letter.codePointAt(0)};`).join('')
const backslashed = (found: string) => `\\${found}`
/** A list's number or letter with its full stop or bracket guarded: "1\." and "\(a)". */
const pointGuarded = (found: string) => (found.startsWith('(') ? `\\${found}` : `${found.slice(0, -1)}\\${found.slice(-1)}`)
const lastByNumber = (found: string) => found.slice(0, -1) + byNumber(found.slice(-1))

export const GUARDS: Record<string, Guard> = {
  rst: {
    first: [
      // Two dots open a comment or a direction to the reader, and the paragraph is not shown at all.
      // A name between colons opens a list of fields; three angles, a session to be tested;
      // two underscores, the target of a link.
      [/^(?:\.\.(?=\s|$)|:(?=[^\s:][^:]*:(?:\s|$))|>>>(?=\s)|__(?=\s))/, backslashed],
      // What opens an item of a list: a dash, a plus, a bullet; a number, a letter or a hash
      // with a full stop or brackets. Pandoc guards the star and none of these.
      [/^(?:[-+•‣⁃](?=\s)|(?:\d+|[#A-Za-z]|[ivxlcdm]+|[IVXLCDM]+)[.)](?=\s)|\((?:\d+|[#A-Za-z]|[ivxlcdm]+|[IVXLCDM]+)\)(?=\s))/, backslashed],
    ],
    // Code with a backtick in it is written by Pandoc as :literal:`…`, with each backtick
    // guarded. reStructuredText's own tools read that; Pandoc's reader keeps the guards as
    // letters. Between doubled backticks the words stand as typed for both, wherever they can.
    finish: (written) =>
      written.replace(/:literal:`((?:\\[\s\S]|[^`\\])*)`/g, (whole, inside: string) => {
        const typed = inside.replace(/\\([\s\S])/g, '$1')
        return typed.includes('``') || /^[`\s]|[`\s]$/.test(typed) || typed.includes('\n') ? whole : `\`\`${typed}\`\``
      }),
  },
  djot: {
    first: [
      [/^#+(?=\s)/, (found) => found.replace(/#/g, '\\#')],
      [/^[-+*:](?=\s)/, backslashed],
      [/^(?:(?:\d+|[A-Z]{1,4})[.)](?=\s)|\((?:\d+|[A-Z]{1,4})\)(?=\s))/i, pointGuarded],
    ],
  },
  asciidoc: {
    // AsciiDoc has no one way to say "this letter is only a letter" that every reader agrees
    // on, except the letter's number. Each was read by Asciidoctor and by Pandoc before it was
    // put here; "{empty}", "+++", "pass:" and a backslash each fail in one of them somewhere.
    code: true,
    anywhere: [
      [/&(?=#?\w+;)/g, byNumber],
      [/[~^*_`#+[\]{}|\\]/g, byNumber],
      // Two colons after a word make it a term, and put another file or a picture here.
      [/:(?=:)/g, byNumber],
      // What is replaced by a sign: (C), (R), (TM), arrows, three dots, two dashes, and a quotation mark that is not inside a word.
      [/\((?=(?:C|R|TM)\))/g, byNumber],
      [/[-=](?=>)|(?<=<)[-=]/g, byNumber],
      [/\.(?=\.\.)/g, byNumber],
      [/-(?=-)/g, byNumber],
      [/(?<![\p{L}\p{N}])'|'(?![\p{L}\p{N}])/gu, byNumber],
    ],
    first: [
      [/^(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION):/, lastByNumber],
      [/^(?:\d+|[A-Z]{1,4})[.)](?=\s)/i, lastByNumber],
      [/^(?:[=.\-:;>!]|\/(?=\/))/, byNumber],
    ],
  },
  mediawiki: {
    anywhere: [[/\[+|\]+|\{{2,}|\}{2,}|\{\||\|\}|'{2,}|~{3,}|\|+|!{2,}|__[A-Z]+__|(?:ISBN|RFC|PMID)(?= \d)|-{4,}/g, nowiki]],
    first: [[/^(?:=+|[*#:;]+|!|\s+)/, nowiki]],
  },
  latex: {
    // A grave accent alone is set as an opening quotation mark; as an accent on nothing it is itself.
    anywhere: [[/`/g, () => '\\`{}']],
  },
}

/**
 * Guard a page, in place, for one format. Gives back the function that puts the guarded
 * letters into what Pandoc then writes.
 */
export function guardPage(tree: Node, guard: Guard | undefined): (written: string) => string {
  const forms: string[] = []
  const standIn = (written: string): string => {
    let at = forms.indexOf(written)
    if (at < 0) at = forms.push(written) - 1
    // More kinds of guarded letters than there are stand-ins cannot happen in a page of words:
    // each kind is a few letters of punctuation. Were it to, the page is written unguarded past it.
    return FIRST_PRIVATE + at <= LAST_PRIVATE ? String.fromCharCode(FIRST_PRIVATE + at) : written
  }
  const guarded = (text: string, first: boolean): string => {
    // A private-use character already in the page stands for itself.
    let out = text.replace(PRIVATE, (found) => standIn(found))
    if (!guard) return out
    if (first) {
      const lead = /^\s*/.exec(out)![0].length
      for (const [mark, write] of guard.first ?? []) {
        const found = mark.exec(out.slice(lead))
        if (found && found.index === 0 && found[0] !== '') {
          out = out.slice(0, lead) + standIn(write(found[0])) + out.slice(lead + found[0].length)
          break
        }
      }
    }
    for (const [mark, write] of guard.anywhere ?? []) out = out.replace(mark, (found) => standIn(write(found)))
    return out
  }
  // Walked in the order it reads, so that "first" means first on its line.
  let first = true
  let inPre = false
  const walk = (node: Node, typed: boolean): void => {
    for (const child of node.children ?? []) {
      if (child.type === 'text') {
        if (!typed && child.value) {
          child.value = guarded(child.value, first)
          if (child.value.trim() !== '') first = false
        } else if (child.value?.trim()) first = false
      } else if (child.type === 'element') {
        const block = BLOCKS.has(child.tagName ?? '')
        if (block) first = true
        const name = child.tagName ?? ''
        const wasPre = inPre
        if (name === 'pre') inPre = true
        walk(child, typed || (AS_TYPED.has(name) && !(guard?.code && name !== 'pre' && !inPre)))
        inPre = wasPre
        if (block) first = true
      }
    }
  }
  walk(tree, false)
  return (written) => {
    const restored = written.replace(PRIVATE, (found) => forms[found.charCodeAt(0) - FIRST_PRIVATE] ?? found)
    return guard?.finish ? guard.finish(restored) : restored
  }
}
