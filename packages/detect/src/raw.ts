// Camera raw files. Most makers built theirs as a TIFF: lists of numbered entries, each list
// describing one picture (a preview, a thumbnail, what the sensor recorded), and each saying
// where in the file that picture's bytes are and how many. LibRaw, which develops them, reads
// some cut-off files as whole ones: it fills what is missing with nothing and reports success.
// So the arithmetic is done here first, and a file whose pictures do not fit inside it is
// refused before LibRaw sees it.

/** The most lists followed. A real file has under a dozen. */
const MOST_LISTS = 64
/** The most pieces one picture may be stored in. */
const MOST_PIECES = 1 << 16

const SHORT = 3
const LONG = 4
const CUT = 'the file stops before the end of a picture it says it holds'

const UNCHECKED = 'This Panasonic raw file packs its picture in a way Omsett cannot check is all there, so it is not converted.'

/**
 * Panasonic's raw files (and Leica's that are the same) are a TIFF in outline only. The first
 * list says where what the sensor recorded begins (entry 280) and never how long it is: it runs
 * to the end of the file. How long it must be follows from the sensor's size and the packing,
 * which stores a fixed number of pixels in every sixteen bytes: fourteen in the older packing
 * (entry 45 says 4), nine in the newer at fourteen bits (5). Measured on fourteen cameras'
 * files. Any other packing has no length worked out here, and is refused in those words.
 */
function panasonicProblem(view: DataView, bytes: Uint8Array): string | null {
  const at = view.getUint32(4, true)
  if (at + 2 > bytes.length) return CUT
  const entries = view.getUint16(at, true)
  if (at + 2 + entries * 12 > bytes.length) return CUT
  const said: Record<number, number> = {}
  for (let i = 0; i < entries; i++) {
    const entry = at + 2 + i * 12
    const tag = view.getUint16(entry, true)
    if (![2, 3, 10, 45, 280].includes(tag)) continue
    said[tag] = view.getUint16(entry + 2, true) === SHORT ? view.getUint16(entry + 8, true) : view.getUint32(entry + 8, true)
  }
  const [width, height, bits, packing, begins] = [said[2], said[3], said[10], said[45], said[280]]
  if (!width || !height || !begins) return 'the file does not say where its picture is'
  const inSixteen = packing === 4 ? 14 : packing === 5 && bits === 14 ? 9 : 0
  if (!inSixteen) return UNCHECKED
  return begins + Math.ceil((width * height) / inSixteen) * 16 > bytes.length ? CUT : null
}

/** The numbers of one entry: where each piece is, or how long. Null where they cannot be read. */
function numbers(view: DataView, entry: number, little: boolean): number[] | null {
  const type = view.getUint16(entry + 2, little)
  const count = view.getUint32(entry + 4, little)
  if (type !== SHORT && type !== LONG) return []
  if (count > MOST_PIECES) return null
  const size = type === SHORT ? 2 : 4
  // Up to four bytes of numbers are kept in the entry itself; more are elsewhere.
  const at = count * size <= 4 ? entry + 8 : view.getUint32(entry + 8, little)
  if (at + count * size > view.byteLength) return null
  const out: number[] = []
  for (let i = 0; i < count; i++) out.push(type === SHORT ? view.getUint16(at + i * 2, little) : view.getUint32(at + i * 4, little))
  return out
}

/**
 * Why a camera raw file built as a TIFF does not hold what it says it holds, or null where it
 * does, or where the file is not built that way and nothing here can say.
 */
export function rawLayoutProblem(bytes: Uint8Array): string | null {
  if (bytes.length < 16) return null
  const little = bytes[0] === 0x49 && bytes[1] === 0x49
  if (!little && !(bytes[0] === 0x4D && bytes[1] === 0x4D)) return null
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  // "IIU": Panasonic's, which says where its picture is in a way of its own.
  if (little && bytes[2] === 0x55 && bytes[3] === 0x00) return panasonicProblem(view, bytes)
  const waiting = [view.getUint32(4, little)]
  const seen = new Set<number>()
  while (waiting.length) {
    const at = waiting.shift()!
    if (at === 0 || seen.has(at)) continue
    if (seen.size >= MOST_LISTS) return null
    seen.add(at)
    // A list that lies past the end was cut off with the rest.
    if (at + 2 > bytes.length) return CUT
    const entries = view.getUint16(at, little)
    const end = at + 2 + entries * 12
    if (end + 4 > bytes.length) return CUT
    const found: Record<number, number[]> = {}
    for (let i = 0; i < entries; i++) {
      const entry = at + 2 + i * 12
      const tag = view.getUint16(entry, little)
      // Where the pieces of a picture are and how long each is: in strips (273, 279), in tiles
      // (324, 325), or as one JPEG (513, 514). And the lists this one names (330).
      if (![273, 279, 324, 325, 513, 514, 330].includes(tag)) continue
      const read = numbers(view, entry, little)
      if (!read) return CUT
      found[tag] = read
    }
    for (const [where, long] of [[273, 279], [324, 325], [513, 514]] as const) {
      const places = found[where]
      if (!places) continue
      const lengths = found[long]
      for (let i = 0; i < places.length; i++) {
        if (places[i]! + (lengths?.[i] ?? 1) > bytes.length) return CUT
      }
    }
    waiting.push(...(found[330] ?? []), view.getUint32(end, little))
  }
  return null
}

/** A raw file's maker, as its first list gives it (entry 271), in capitals. Empty where it gives none. */
export function tiffMaker(bytes: Uint8Array): string {
  if (bytes.length < 16) return ''
  const little = bytes[0] === 0x49
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const at = view.getUint32(4, little)
  if (at + 2 > bytes.length) return ''
  const entries = view.getUint16(at, little)
  for (let i = 0; i < entries && at + 2 + (i + 1) * 12 <= bytes.length; i++) {
    const entry = at + 2 + i * 12
    if (view.getUint16(entry, little) !== 271) continue
    const count = Math.min(view.getUint32(entry + 4, little), 64)
    const where = count <= 4 ? entry + 8 : view.getUint32(entry + 8, little)
    if (where + count > bytes.length) return ''
    let maker = ''
    for (let n = 0; n < count && bytes[where + n] !== 0; n++) maker += String.fromCharCode(bytes[where + n]!)
    return maker.toUpperCase()
  }
  return ''
}

/**
 * Whether one of the lists the first list names (entry 330) describes a picture as a sensor
 * records it: one colour to a pixel (entry 262 says 32803), or packed Nikon's way (259 says
 * 34713). A TIFF that is only a picture has no such list.
 */
export function holdsSensorPicture(bytes: Uint8Array): boolean {
  if (bytes.length < 16) return false
  const little = bytes[0] === 0x49
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const entriesOf = (at: number) => (at >= 8 && at + 2 <= bytes.length ? Math.min(view.getUint16(at, little), Math.floor((bytes.length - at - 2) / 12)) : 0)
  const first = view.getUint32(4, little)
  for (let i = 0; i < entriesOf(first); i++) {
    const entry = first + 2 + i * 12
    if (view.getUint16(entry, little) !== 330) continue
    for (const at of numbers(view, entry, little) ?? []) {
      for (let n = 0; n < entriesOf(at); n++) {
        const inner = at + 2 + n * 12
        const tag = view.getUint16(inner, little)
        const value = view.getUint16(inner + 2, little) === SHORT ? view.getUint16(inner + 8, little) : view.getUint32(inner + 8, little)
        if ((tag === 262 && value === 32803) || (tag === 259 && value === 34713)) return true
      }
    }
  }
  return false
}

/** Whether these bytes open as a TIFF does: which way round its numbers are, and the number 42. */
export function isTiff(bytes: Uint8Array): boolean {
  if (bytes.length < 8) return false
  return (bytes[0] === 0x49 && bytes[1] === 0x49 && bytes[2] === 0x2A && bytes[3] === 0x00) || (bytes[0] === 0x4D && bytes[1] === 0x4D && bytes[2] === 0x00 && bytes[3] === 0x2A)
}

/** Whether a TIFF's first list has an entry with this number. */
export function hasEntry(bytes: Uint8Array, wanted: number): boolean {
  if (bytes.length < 16) return false
  const little = bytes[0] === 0x49
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const at = view.getUint32(4, little)
  if (at < 8 || at + 2 > bytes.length) return false
  const entries = view.getUint16(at, little)
  for (let i = 0; i < entries && at + 2 + (i + 1) * 12 <= bytes.length; i++) {
    if (view.getUint16(at + 2 + i * 12, little) === wanted) return true
  }
  return false
}
