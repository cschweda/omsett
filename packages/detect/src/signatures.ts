import type { Dimensions } from './dimensions'

// Formats the detection library does not know. Each is recognised here by its own signature,
// or, where a format has none, by a header that is consistent in every field.

const view = (bytes: Uint8Array) => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
const ascii = (bytes: Uint8Array, start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end))
const starts = (bytes: Uint8Array, ...values: number[]) => values.every((value, i) => bytes[i] === value)

interface Sniffed {
  ext: string
  mime: string
  dimensions: Dimensions | null
}

/** Netpbm: "P" and a digit, then the size as text. Comments start with "#". */
function pnm(bytes: Uint8Array): Sniffed | null {
  if (bytes[0] !== 0x50 || bytes[1]! < 0x31 || bytes[1]! > 0x37) return null
  if (![0x0A, 0x0D, 0x20, 0x09].includes(bytes[2]!)) return null
  // After the two characters comes a number or a comment, and nothing else: "P1 incidents this
  // week" is somebody's notes.
  const text = ascii(bytes, 0, Math.min(bytes.length, 4096))
  if (bytes[1] !== 0x37 && !/^P[1-6]\s+(?:#|\d)/.test(text)) return null
  if (bytes[1] === 0x37 && !/^P7\s*[\r\n]/.test(text)) return null
  let dimensions: Dimensions | null = null
  if (bytes[1] === 0x37) {
    // A size given twice is the last one given: that is the one a reader ends up with.
    const header = text.split(/\nENDHDR/)[0]!
    const width = [...header.matchAll(/[\r\n]WIDTH\s+(\d{1,9})(?=\s)/g)].at(-1)
    const height = [...header.matchAll(/[\r\n]HEIGHT\s+(\d{1,9})(?=\s)/g)].at(-1)
    if (width && height) dimensions = { width: Number(width[1]), height: Number(height[1]) }
  } else {
    const tokens = text
      .slice(2)
      // A comment ends at the end of its line, and a line ends at either kind of line break.
      .split(/\r\n|\r|\n/)
      .map((line) => line.split('#')[0]!)
      .join(' ')
      .trim()
      .split(/\s+/)
    if (/^\d{1,9}$/.test(tokens[0] ?? '') && /^\d{1,9}$/.test(tokens[1] ?? '')) {
      dimensions = { width: Number(tokens[0]), height: Number(tokens[1]) }
    }
  }
  return { ext: 'pnm', mime: 'image/x-portable-anymap', dimensions }
}

/** PCX: a fixed first byte, a known version, run-length encoding, a sane bit depth. */
function pcx(bytes: Uint8Array): Sniffed | null {
  if (bytes.length < 128 || bytes[0] !== 0x0A || ![0, 2, 3, 4, 5].includes(bytes[1]!) || bytes[2] !== 1) return null
  if (![1, 2, 4, 8].includes(bytes[3]!) || bytes[64] !== 0) return null
  const v = view(bytes)
  const width = v.getUint16(8, true) - v.getUint16(4, true) + 1
  const height = v.getUint16(10, true) - v.getUint16(6, true) + 1
  if (width <= 0 || height <= 0) return null
  return { ext: 'pcx', mime: 'image/x-pcx', dimensions: { width, height } }
}

/** SGI: 01 DA, then storage (0 or 1) and bytes per channel (1 or 2). */
function sgi(bytes: Uint8Array): Sniffed | null {
  if (bytes.length < 12 || !starts(bytes, 0x01, 0xDA) || bytes[2]! > 1 || ![1, 2].includes(bytes[3]!)) return null
  const v = view(bytes)
  return { ext: 'sgi', mime: 'image/x-sgi', dimensions: { width: v.getUint16(6), height: v.getUint16(8) } }
}

/** Sun Raster: a four-byte signature, then width and height. */
function ras(bytes: Uint8Array): Sniffed | null {
  if (bytes.length < 12 || !starts(bytes, 0x59, 0xA6, 0x6A, 0x95)) return null
  const v = view(bytes)
  return { ext: 'ras', mime: 'image/x-sun-raster', dimensions: { width: v.getUint32(4), height: v.getUint32(8) } }
}

/** Radiance HDR: a text header, a blank line, then the size as "-Y 200 +X 320". */
function hdr(bytes: Uint8Array): Sniffed | null {
  const text = ascii(bytes, 0, Math.min(bytes.length, 4096))
  if (!/^#\?(?:RADIANCE|RGBE)\r?\n/.test(text)) return null
  const size = /\n[-+]Y (\d{1,9}) [-+]X (\d{1,9})\n/.exec(text)
  return {
    ext: 'hdr',
    mime: 'image/vnd.radiance',
    dimensions: size ? { width: Number(size[2]), height: Number(size[1]) } : null,
  }
}

/** OpenEXR: a four-byte signature; the size is the "dataWindow" attribute, a box of four numbers. */
function exr(bytes: Uint8Array): Sniffed | null {
  if (!starts(bytes, 0x76, 0x2F, 0x31, 0x01)) return null
  const at = ascii(bytes, 0, Math.min(bytes.length, 65536)).indexOf('dataWindow\0box2i\0')
  let dimensions: Dimensions | null = null
  if (at >= 0 && at + 37 <= bytes.length) {
    const v = view(bytes)
    const box = at + 21 // past the two names and the four-byte length
    const width = v.getInt32(box + 8, true) - v.getInt32(box, true) + 1
    const height = v.getInt32(box + 12, true) - v.getInt32(box + 4, true) + 1
    if (width > 0 && height > 0) dimensions = { width, height }
  }
  return { ext: 'exr', mime: 'image/x-exr', dimensions }
}

/**
 * TGA has no signature at all, so every field of its header must agree: a known picture type,
 * a colour map only where that type has one, a real size, a real bit depth.
 */
function tga(bytes: Uint8Array): Sniffed | null {
  if (bytes.length < 18) return null
  const [mapType, type] = [bytes[1]!, bytes[2]!]
  const v = view(bytes)
  const mapped = type === 1 || type === 9
  if (![1, 2, 3, 9, 10, 11].includes(type) || mapType !== (mapped ? 1 : 0)) return null
  if (mapped ? ![15, 16, 24, 32].includes(bytes[7]!) : v.getUint16(3, true) + v.getUint16(5, true) + bytes[7]! !== 0) return null
  const depths = type === 3 || type === 11 ? [8, 16] : mapped ? [8] : [15, 16, 24, 32]
  if (!depths.includes(bytes[16]!) || (bytes[17]! & 0xC0) !== 0) return null
  const width = v.getUint16(12, true)
  const height = v.getUint16(14, true)
  if (width === 0 || height === 0) return null
  return { ext: 'tga', mime: 'image/x-tga', dimensions: { width, height } }
}

/** QOI: the letters "qoif", then width and height. */
function qoi(bytes: Uint8Array): Sniffed | null {
  if (bytes.length < 12 || !starts(bytes, 0x71, 0x6F, 0x69, 0x66)) return null
  const v = view(bytes)
  return { ext: 'qoi', mime: 'image/qoi', dimensions: { width: v.getUint32(4), height: v.getUint32(8) } }
}

/** DirectDraw Surface: "DDS " and a header that says it is 124 bytes long; height, then width. */
function dds(bytes: Uint8Array): Sniffed | null {
  if (bytes.length < 20 || !starts(bytes, 0x44, 0x44, 0x53, 0x20)) return null
  const v = view(bytes)
  if (v.getUint32(4, true) !== 124) return null
  return { ext: 'dds', mime: 'image/vnd.ms-dds', dimensions: { width: v.getUint32(16, true), height: v.getUint32(12, true) } }
}

/**
 * FITS: lines of exactly eighty characters, the first saying "SIMPLE = T". The size is given
 * as NAXIS1 and NAXIS2, somewhere before the line that says END. A file with no picture in its
 * first part (NAXIS of 0 or 1) has no size to give here.
 */
function fits(bytes: Uint8Array): Sniffed | null {
  if (bytes.length < 80 || !/^SIMPLE {2}= {20}T(?: |\/)/.test(ascii(bytes, 0, 32))) return null
  const size: Record<string, number> = {}
  // A header is a few dozen lines. Past a thousand without an END, the size stays unknown.
  for (let line = 1; line < 1000 && (line + 1) * 80 <= bytes.length; line++) {
    const card = ascii(bytes, line * 80, line * 80 + 80)
    if (card.startsWith('END ')) break
    const axis = /^NAXIS([12]) {2}= {1,20}(\d{1,9}) *(?:\/|$)/.exec(card.slice(0, 31).trimEnd())
    // A size given twice is the last one given.
    if (axis) size[axis[1]!] = Number(axis[2])
  }
  const dimensions = size['1'] !== undefined && size['2'] !== undefined ? { width: size['1'], height: size['2'] } : null
  return { ext: 'fits', mime: 'image/fits', dimensions }
}

/** Sun and NeXT sound: ".snd", then six numbers. A sound has no width or height. */
function au(bytes: Uint8Array): Sniffed | null {
  if (bytes.length < 24 || !starts(bytes, 0x2E, 0x73, 0x6E, 0x64)) return null
  return { ext: 'au', mime: 'audio/basic', dimensions: null }
}

/**
 * TTA, the True Audio format: "TTA1", then a header of 22 bytes whose format is 1 or 2 (whole
 * numbers or floating point) and whose channel count is at least one.
 */
function tta(bytes: Uint8Array): Sniffed | null {
  if (bytes.length < 22 || !starts(bytes, 0x54, 0x54, 0x41, 0x31)) return null
  const format = bytes[4]! | (bytes[5]! << 8)
  const channels = bytes[6]! | (bytes[7]! << 8)
  if ((format !== 1 && format !== 2) || channels === 0) return null
  return { ext: 'tta', mime: 'audio/x-tta', dimensions: null }
}

/**
 * RF64 and BW64: WAV with room for lengths past four gigabytes, and the name of a WAV. "RF64" or
 * "BW64", then "WAVE". The table of long lengths that must follow is the reader's to check, so
 * that a file without one is told why it is refused.
 */
function rf64(bytes: Uint8Array): Sniffed | null {
  if (bytes.length < 16 || !(starts(bytes, 0x52, 0x46, 0x36, 0x34) || starts(bytes, 0x42, 0x57, 0x36, 0x34))) return null
  const at = (offset: number, ...values: number[]) => values.every((value, i) => bytes[offset + i] === value)
  if (!at(8, 0x57, 0x41, 0x56, 0x45)) return null
  return { ext: 'wav', mime: 'audio/wav', dimensions: null }
}

/** Sony's Wave64: sixteen bytes that name its outermost part, then sixteen that name it a sound. */
function w64(bytes: Uint8Array): Sniffed | null {
  const RIFF = [0x72, 0x69, 0x66, 0x66, 0x2E, 0x91, 0xCF, 0x11, 0xA5, 0xD6, 0x28, 0xDB, 0x04, 0xC1, 0x00, 0x00]
  const WAVE = [0x77, 0x61, 0x76, 0x65, 0xF3, 0xAC, 0xD3, 0x11, 0x8C, 0xD1, 0x00, 0xC0, 0x4F, 0x8E, 0xDB, 0x8A]
  if (bytes.length < 40 || !RIFF.every((value, i) => bytes[i] === value) || !WAVE.every((value, i) => bytes[24 + i] === value)) return null
  return { ext: 'w64', mime: 'audio/x-w64', dimensions: null }
}

const sized = (width: number, height: number): Dimensions | null => (width > 0 && height > 0 ? { width, height } : null)

/** DPX: "SDPX", or "XPDS" where the numbers are written low byte first. The size is in the picture's own header, at 772. */
function dpx(bytes: Uint8Array): Sniffed | null {
  const magic = ascii(bytes, 0, 4)
  if (magic !== 'SDPX' && magic !== 'XPDS') return null
  const low = magic === 'XPDS'
  return { ext: 'dpx', mime: 'image/x-dpx', dimensions: bytes.length >= 780 ? sized(view(bytes).getUint32(772, low), view(bytes).getUint32(776, low)) : null }
}

/** Cineon: 80 2A 5F D7. */
function cin(bytes: Uint8Array): Sniffed | null {
  if (!starts(bytes, 0x80, 0x2A, 0x5F, 0xD7)) return null
  return { ext: 'cin', mime: 'image/cineon', dimensions: bytes.length >= 208 ? sized(view(bytes).getUint32(200), view(bytes).getUint32(204)) : null }
}

/** Farbfeld: the word, then the size. */
function farbfeld(bytes: Uint8Array): Sniffed | null {
  if (bytes.length < 16 || ascii(bytes, 0, 8) !== 'farbfeld') return null
  return { ext: 'farbfeld', mime: 'image/x-farbfeld', dimensions: sized(view(bytes).getUint32(8), view(bytes).getUint32(12)) }
}

/** A Portable FloatMap: "PF" or "Pf", then the size as text. Nothing else follows those letters with two numbers and a scale. */
function pfm(bytes: Uint8Array): Sniffed | null {
  if (bytes[0] !== 0x50 || (bytes[1] !== 0x46 && bytes[1] !== 0x66)) return null
  const size = /^P[Ff]\s+(\d{1,9})\s+(\d{1,9})\s+-?\d/.exec(ascii(bytes, 0, Math.min(bytes.length, 64)))
  return size ? { ext: 'pfm', mime: 'image/x-portable-floatmap', dimensions: sized(Number(size[1]), Number(size[2])) } : null
}

/** PGX: "PG", which way round its numbers are, whether they are signed, how many bits, and the size. */
function pgx(bytes: Uint8Array): Sniffed | null {
  const size = /^PG (?:ML|LM) ?[+-]? ?\d{1,2} (\d{1,9}) (\d{1,9})\n/.exec(ascii(bytes, 0, Math.min(bytes.length, 48)))
  return size ? { ext: 'pgx', mime: 'image/x-pgx', dimensions: sized(Number(size[1]), Number(size[2])) } : null
}

/** FL32: the name, then height, width and how many channels (one to four). */
function fl32(bytes: Uint8Array): Sniffed | null {
  if (bytes.length < 16 || ascii(bytes, 0, 4) !== 'FL32') return null
  const v = view(bytes)
  const channels = v.getUint32(12, true)
  if (channels < 1 || channels > 4) return null
  return { ext: 'fl32', mime: 'image/x-fl32', dimensions: sized(v.getUint32(8, true), v.getUint32(4, true)) }
}

/** JNG: PNG's signature with a J, and its first chunk is the header. */
function jng(bytes: Uint8Array): Sniffed | null {
  if (bytes.length < 24 || !starts(bytes, 0x8B, 0x4A, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A) || ascii(bytes, 12, 16) !== 'JHDR') return null
  return { ext: 'jng', mime: 'image/x-jng', dimensions: sized(view(bytes).getUint32(16), view(bytes).getUint32(20)) }
}

/** MIFF: ImageMagick's own. A header of text that gives the size among much else, ended by a colon and a form feed. */
function miff(bytes: Uint8Array): Sniffed | null {
  if (ascii(bytes, 0, 14) !== 'id=ImageMagick') return null
  const header = ascii(bytes, 0, Math.min(bytes.length, 4096)).split('\f')[0]!
  const columns = /\bcolumns=(\d{1,9})\b/.exec(header)
  const rows = /\brows=(\d{1,9})\b/.exec(header)
  return { ext: 'miff', mime: 'image/x-miff', dimensions: columns && rows ? sized(Number(columns[1]), Number(rows[1])) : null }
}

/** VIFF: AB 01, a release and a version that were only ever 1 and 3, and a byte that says which way round its numbers are. */
function viff(bytes: Uint8Array): Sniffed | null {
  if (bytes.length < 1024 || !starts(bytes, 0xAB, 0x01, 0x01, 0x03) || ![0x02, 0x08].includes(bytes[4]!)) return null
  const low = bytes[4] === 0x08
  return { ext: 'viff', mime: 'image/x-viff', dimensions: sized(view(bytes).getUint32(520, low), view(bytes).getUint32(524, low)) }
}

/** VICAR: a label of text that opens with its own length, and names its lines (NL) and samples to a line (NS). */
function vicar(bytes: Uint8Array): Sniffed | null {
  if (ascii(bytes, 0, 8) !== 'LBLSIZE=') return null
  const label = ascii(bytes, 0, Math.min(bytes.length, 4096))
  const lines = /\bNL=(\d{1,9})\b/.exec(label)
  const samples = /\bNS=(\d{1,9})\b/.exec(label)
  return { ext: 'vicar', mime: 'image/x-vicar', dimensions: lines && samples ? sized(Number(samples[1]), Number(lines[1])) : null }
}

/** DCX: a number, then where each page is. Each page is a PCX, and the size is the first page's. */
function dcx(bytes: Uint8Array): Sniffed | null {
  if (bytes.length < 8 || !starts(bytes, 0xB1, 0x68, 0xDE, 0x3A)) return null
  const first = view(bytes).getUint32(4, true)
  const page = first >= 8 && first + 128 <= bytes.length ? pcx(bytes.subarray(first)) : null
  return { ext: 'dcx', mime: 'image/x-dcx', dimensions: page?.dimensions ?? null }
}

/** PICT: 512 bytes that are the application's, a length, the picture's frame, and then the mark of version 2. */
function pict(bytes: Uint8Array): Sniffed | null {
  if (bytes.length < 528 || bytes[522] !== 0x00 || bytes[523] !== 0x11 || bytes[524] !== 0x02 || bytes[525] !== 0xFF || bytes[526] !== 0x0C || bytes[527] !== 0x00) return null
  const v = view(bytes)
  return { ext: 'pict', mime: 'image/x-pict', dimensions: sized(v.getUint16(520) - v.getUint16(516), v.getUint16(518) - v.getUint16(514)) }
}

/** X BitMap and X PixMap: C program text. A bitmap defines a width and a height and then its bits; a pixmap says what it is in a comment. */
function xText(bytes: Uint8Array): Sniffed | null {
  if (bytes[0] !== 0x23 && bytes[0] !== 0x2F) return null
  const text = ascii(bytes, 0, Math.min(bytes.length, 2048))
  if (/^\/\* XPM \*\//.test(text)) {
    const size = /"\s*(\d{1,9})\s+(\d{1,9})\s+\d+\s+\d+/.exec(text)
    return { ext: 'xpm', mime: 'image/x-xpixmap', dimensions: size ? sized(Number(size[1]), Number(size[2])) : null }
  }
  const bitmap = /^#define[ \t]+\w*width[ \t]+(\d{1,9})[ \t]*[\r\n]+#define[ \t]+\w*height[ \t]+(\d{1,9})[ \t]*[\r\n]+(?:#define[ \t]+\w+[ \t]+-?\d+[ \t]*[\r\n]+){0,2}static[ \t]+(?:const[ \t]+)?(?:unsigned[ \t]+)?(?:char|short)[ \t]+\w*bits[ \t]*\[[ \t]*\][ \t]*=/.exec(text)
  return bitmap ? { ext: 'xbm', mime: 'image/x-xbitmap', dimensions: sized(Number(bitmap[1]), Number(bitmap[2])) } : null
}

/** Olympus raw: a TIFF in all but its mark, which is "RO" or "RS" (or "OR" where its numbers are written high byte first). */
function orf(bytes: Uint8Array): Sniffed | null {
  const mark = ascii(bytes, 0, 4)
  return mark === 'IIRO' || mark === 'IIRS' || mark === 'MMOR' ? { ext: 'orf', mime: 'image/x-olympus-orf', dimensions: null } : null
}

/** Canon's first raw format: "II", the length of its header, and the words HEAPCCDR. */
function crw(bytes: Uint8Array): Sniffed | null {
  return ascii(bytes, 0, 2) === 'II' && ascii(bytes, 6, 14) === 'HEAPCCDR' ? { ext: 'crw', mime: 'image/x-canon-crw', dimensions: null } : null
}

/** Strongest signatures first; TGA, which has none, last. */
export function sniff(bytes: Uint8Array): Sniffed | null {
  for (const test of [orf, crw, qoi, exr, ras, dds, fits, au, tta, rf64, w64, hdr, sgi, dpx, cin, farbfeld, jng, miff, viff, vicar, dcx, fl32, pfm, pgx, xText, pict, pnm, pcx, tga]) {
    const found = test(bytes)
    if (found) return found
  }
  return null
}
