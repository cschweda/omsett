// Whether the commands a LaTeX document defines for itself can be followed.
//
// Nearly every LaTeX document defines a few (\newcommand{\product}{Omsett}), and one read
// without following them loses every word they stand for. But a command may be defined as
// itself, or as two of another that is two of a third, and Pandoc follows such a definition
// until the browser stops it. So the definitions are worked through here first, by length
// alone: how long would this document be with every command written out? That takes a step
// for each command used, however much text the commands would make, and it finds the command
// that never ends (by how deep it goes) and the one that multiplies (by how long it gets).
//
// Where the answer is no, or the document defines commands in a way this does not model, the
// document is read with its own commands not followed, and the result says so. Nothing here
// decides what the document says: it only decides whether Pandoc may be let loose on it.

/** Ways of defining or calling a command that are not modelled here. */
const NOT_MODELLED = /\\(?:csname|expandafter|futurelet|afterassignment|aftergroup|catcode|(?:New|Renew|Provide|Declare)Document(?:Command|Environment)|newif|loop|foreach|uppercase|lowercase)(?![A-Za-z@])/
const DEFINING = new Set(['newcommand', 'renewcommand', 'providecommand', 'DeclareRobustCommand', 'def', 'gdef', 'edef', 'xdef', 'let', 'newenvironment', 'renewenvironment'])
const DEFINES = /\\(?:(?:re|provide)?newcommand|DeclareRobustCommand|[egx]?def|let|(?:re)?newenvironment)(?![A-Za-z@])/

const MAX_DEPTH = 64
const MAX_STEPS = 200_000
const MAX_LENGTH = 8 * 1024 * 1024

interface Defined {
  params: number
  /** What the first argument is when it is left out, where the command allows that. */
  optional: string | null
  body: string
  /** The length, where it was worked out as the command was defined (\edef). */
  fixed?: number
}

class NotFollowed extends Error {}

const TOKEN = /[^\\#{}]+|\\[A-Z@]+[ \t]*\n?[ \t]*|\\[\s\S]|#\d|##|[#{}]/iy

export function commandsCanBeFollowed(source: string): boolean {
  // Comments are not read, by LaTeX or here.
  const text = source.replace(/((?:^|[^\\])(?:\\\\)*)%[^\n]*/gm, '$1')
  if (!DEFINES.test(text)) return true
  if (NOT_MODELLED.test(text)) return false
  const defined = new Map<string, Defined>()
  let steps = 0

  /** The group that opens at `at`, without its braces, and where it ends. */
  const group = (from: string, at: number): [string, number] => {
    let depth = 0
    for (let i = at; i < from.length; i++) {
      const c = from[i]
      if (c === '\\') i++
      else if (c === '{') depth++
      else if (c === '}' && --depth === 0) return [from.slice(at + 1, i), i + 1]
    }
    throw new NotFollowed()
  }
  const spaces = (from: string, at: number): number => {
    while (at < from.length && /\s/.test(from[at]!)) at++
    return at
  }
  /** One argument: a group, or the one thing that stands there. */
  const argument = (from: string, at: number): [string, number] => {
    at = spaces(from, at)
    if (from[at] === '{') return group(from, at)
    TOKEN.lastIndex = at
    const one = TOKEN.exec(from)
    if (!one) return ['', at]
    return [one[0].length > 1 && !one[0].startsWith('\\') && !one[0].startsWith('#') ? one[0][0]! : one[0], at + (one[0].startsWith('\\') || one[0].startsWith('#') ? one[0].length : 1)]
  }
  const bracketed = (from: string, at: number): [string, number] | null => {
    const start = spaces(from, at)
    if (from[start] !== '[') return null
    const end = from.indexOf(']', start)
    if (end < 0) throw new NotFollowed()
    return [from.slice(start + 1, end), end + 1]
  }

  const call = (to: Defined, from: string, at: number, args: number[], depth: number): [number, number] => {
    if (++steps > MAX_STEPS || depth > MAX_DEPTH) throw new NotFollowed()
    const lengths: number[] = []
    let left = to.params
    if (to.optional !== null && left > 0) {
      const given = bracketed(from, at)
      if (given) at = given[1]
      lengths.push(length(given ? given[0] : to.optional, args, depth))
      left--
    }
    for (; left > 0; left--) {
      const [inside, end] = argument(from, at)
      lengths.push(length(inside, args, depth))
      at = end
    }
    return [to.fixed ?? length(to.body, lengths, depth + 1), at]
  }

  /** A definition that begins after its command's name at `at`. Gives where it ends. */
  const define = (name: string, from: string, at: number): number => {
    if (name === 'let') {
      const made = /\s*\\([A-Z@]+)\s*(?:=\s*)?\\([A-Z@]+)/iy
      made.lastIndex = at
      const found = made.exec(from)
      if (!found) throw new NotFollowed()
      // A copy of what the other command is now, whatever either is made later.
      const other = defined.get(found[2]!)
      if (other) defined.set(found[1]!, other)
      else defined.delete(found[1]!)
      return made.lastIndex
    }
    if (name.endsWith('def')) {
      const made = /\s*\\([A-Z@]+)((?:#\d)*)\s*(?=\{)/iy
      made.lastIndex = at
      const found = made.exec(from)
      if (!found) throw new NotFollowed()
      const [body, end] = group(from, made.lastIndex)
      const params = found[2]!.length / 2
      if (name === 'edef' || name === 'xdef') {
        // Worked out as it is defined, from what its commands are at that moment.
        if (params > 0) throw new NotFollowed()
        defined.set(found[1]!, { params: 0, optional: null, body: '', fixed: length(body, [], 1) })
      } else defined.set(found[1]!, { params, optional: null, body })
      return end
    }
    const environment = name.endsWith('environment')
    const made = environment ? /\*?\s*\{([A-Z@*]+)\}/iy : /\*?\s*(?:\{\s*\\([A-Z@]+)\s*\}|\\([A-Z@]+))/iy
    made.lastIndex = at
    const found = made.exec(from)
    if (!found) throw new NotFollowed()
    at = made.lastIndex
    const count = bracketed(from, at)
    let params = 0
    let optional: string | null = null
    if (count) {
      if (!/^\s*\d\s*$/.test(count[0])) throw new NotFollowed()
      params = Number(count[0])
      at = count[1]
      const fallback = bracketed(from, at)
      if (fallback) {
        optional = fallback[0]
        at = fallback[1]
      }
    }
    at = spaces(from, at)
    if (from[at] !== '{') throw new NotFollowed()
    const [body, end] = group(from, at)
    if (!environment) {
      defined.set((found[1] ?? found[2])!, { params, optional, body })
      return end
    }
    const closes = spaces(from, end)
    if (from[closes] !== '{') throw new NotFollowed()
    const [closing, done] = group(from, closes)
    defined.set(`begin ${found[1]}`, { params, optional, body })
    defined.set(`end ${found[1]}`, { params: 0, optional: null, body: closing })
    return done
  }

  /** How long this text is with every command in it written out. */
  const length = (from: string, args: number[], depth: number): number => {
    let total = 0
    let at = 0
    while (at < from.length) {
      TOKEN.lastIndex = at
      const token = TOKEN.exec(from)
      if (!token) break
      const found = token[0]
      at = TOKEN.lastIndex
      if (depth > 0 && ++steps > MAX_STEPS) throw new NotFollowed()
      if (found.startsWith('#') && found.length === 2 && found !== '##') total += args[Number(found[1]) - 1] ?? 0
      else if (found.startsWith('\\') && /^\\[A-Z@]/i.test(found)) {
        let name = found.slice(1).trim()
        if (DEFINING.has(name)) {
          // A command that defines commands as it is used is not modelled.
          if (depth > 0) throw new NotFollowed()
          at = define(name, from, at)
          continue
        }
        if (name === 'begin' || name === 'end') {
          const which = /\s*\{([A-Z@*]+)\}/iy
          which.lastIndex = at
          const environment = which.exec(from)
          if (environment && defined.has(`${name} ${environment[1]}`)) {
            name = `${name} ${environment[1]}`
            at = which.lastIndex
          }
        }
        const to = defined.get(name)
        if (to) {
          const [made, end] = call(to, from, at, args, depth)
          total += made
          at = end
        } else total += found.length
      } else total += found.length
      if (total > MAX_LENGTH) throw new NotFollowed()
    }
    return total
  }

  try {
    length(text, [], 0)
    return true
  } catch (error) {
    if (error instanceof NotFollowed) return false
    throw error
  }
}
