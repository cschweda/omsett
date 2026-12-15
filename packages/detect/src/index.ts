import type { Format } from '@omsett/registry'
import { fileTypeFromBuffer } from 'file-type'
import { HEADER_BYTES, readDimensions, type Dimensions } from './dimensions'
import { officeKind } from './cfb'
import { gunzip } from './gzip'
import { readIcns } from './icns'
import { hasEntry, holdsSensorPicture, isTiff, tiffMaker } from './raw'
import { sniff } from './signatures'
import { svgDimensions, svgRoot } from './svg'
import { isTarHeader } from './tar'
import { sniffText } from './text'

export { readDimensions, type Dimensions } from './dimensions'
export { MAX_BYTES, MAX_PIXELS, MAX_WORKING_BYTES, TOO_LARGE, pixelCount, sizeProblem, workingBytes } from './guard'
export { layoutProblem, pictureOnly, structureProblem } from './structure'
export { readDicom, type Dicom } from './dicom'
export { crc32, pngStructureProblem } from './png-structure'
export { gunzip } from './gzip'
export { isCfb, readCfb, type Cfb } from './cfb'
export { ICNS_PACKED, readIcns, type Icns, type IcnsPicture } from './icns'
export { isTarHeader } from './tar'
export { KNOWN_BY_NAME } from './text'

const DRAFTER = 'application/vnd.drafter.package+zip'
/** Whether a ZIP's first entry is `mimetype`, stored, holding the Drafter media type. */
function isDrafter(head: Uint8Array): boolean {
  const expected = `mimetype${DRAFTER}`
  if (head.length < 30 + expected.length || head[8] !== 0 || head[26] !== 8 || head[28] !== 0) return false
  for (let i = 0; i < expected.length; i++) if (head[30 + i] !== expected.codePointAt(i)) return false
  return true
}

export type Detection =
  | { kind: 'known'; format: Format; ext: string; mime: string; dimensions: Dimensions | null }
  | { kind: 'unregistered'; ext: string; mime: string }
  | { kind: 'unknown' }

/**
 * Identify a file by its contents and read its dimensions from the header. The name is used for
 * one thing only: to tell apart the plain-text data formats (YAML, TOML, CSV, TSV) whose
 * contents cannot say which they are. Never throws: anything unreadable is `unknown`.
 */
/** Kinds of file that are, or may be, text from their first byte to their last. */
const WRITTEN_AS_TEXT = new Set(['xml', 'svg', 'pdf', 'rtf', 'ps', 'eps', 'vcf', 'ics', 'vtt', 'pnm', 'hdr', 'xbm', 'xpm', 'vicar'])

/** Whether these bytes read as text and nothing else: UTF-8, with no control codes but tabs and line breaks. */
function isPlainText(head: Uint8Array): boolean {
  if (head.length === 0) return false
  for (const byte of head) if (byte < 0x20 && byte !== 0x09 && byte !== 0x0A && byte !== 0x0D && byte !== 0x0C) return false
  try {
    // The last few bytes may be half a character, where the sample stops short of the file.
    new TextDecoder('utf-8', { fatal: true }).decode(head.subarray(0, head.length >= HEADER_BYTES ? head.length - 3 : head.length))
    return true
  } catch {
    return false
  }
}

export async function detect(blob: Blob, formats: Format[], name?: string): Promise<Detection> {
  try {
    const head = new Uint8Array(await blob.slice(0, HEADER_BYTES).arrayBuffer())
    let found: { ext: string; mime: string } | undefined = await fileTypeFromBuffer(head)
    // A signature is a few bytes, and some are letters: a table whose first column is "BMI"
    // opens with the two that mean a bitmap. A file that is text all the way through is not
    // a picture, a program or a film, whatever its first letters spell.
    const plain = isPlainText(head)
    if (found && plain && !WRITTEN_AS_TEXT.has(found.ext)) found = undefined
    // SVG is text and has no magic bytes: the most the library can say is "XML", or nothing.
    const root = !found || found.ext === 'xml' ? svgRoot(head) : null
    if (root) found = { ext: 'svg', mime: 'image/svg+xml' }
    let dimensions: Dimensions | null | undefined
    // Formats the library does not know, each by its own signature.
    // A TGA begins with the same bytes as an icon or cursor. An icon file says how many pictures
    // it holds, and that is never none; where it says none, the file is not an icon.
    const emptyIcon = (found?.ext === 'ico' || found?.ext === 'cur') && head[4] === 0 && head[5] === 0
    if (emptyIcon) found = undefined
    // Photoshop's large-document format opens with the same four letters as a PSD; the number
    // after them is 2 where a PSD's is 1.
    if (found?.ext === 'psd' && head[4] === 0 && head[5] === 2) found = { ext: 'psb', mime: 'image/vnd.adobe.photoshop' }
    // A TIFF keeps its list of entries wherever its writer liked, and many put it after the
    // picture: past the part of the file read here, in any picture of some size. The library
    // then says nothing. The list is read from where the file says it is, and set down as if
    // it came first, which is all the size and the kind of TIFF are read from.
    if (!found && isTiff(head)) {
      const little = head[0] === 0x49
      const at = new DataView(head.buffer, head.byteOffset, head.byteLength).getUint32(4, little)
      if (at >= 8 && at + 2 > head.length && at < blob.size) {
        const list = new Uint8Array(await blob.slice(at, at + 64 * 1024).arrayBuffer())
        const moved = new Uint8Array(8 + list.length)
        moved.set(head.subarray(0, 4))
        new DataView(moved.buffer).setUint32(4, 8, little)
        moved.set(list, 8)
        // An entry numbered 50706 is the version of DNG a file is written to; no other TIFF has it.
        found = hasEntry(moved, 50706) ? { ext: 'dng', mime: 'image/x-adobe-dng' } : { ext: 'tif', mime: 'image/tiff' }
        // A DNG's size is among lists this one names, which were not read: it is left unknown.
        dimensions = found.ext === 'tif' ? readDimensions('tif', moved) : null
      }
    }
    // A Nikon raw file is a TIFF, and some are all the library can call one. Read as a TIFF it
    // would give its thumbnail. The maker's name, and a picture stored as a sensor records it
    // among the lists the first one names, say which it is.
    if (found?.ext === 'tif' && tiffMaker(head).startsWith('NIKON') && holdsSensorPicture(head)) found = { ext: 'nef', mime: 'image/x-nikon-nef' }
    const sniffed = found ? null : sniff(head)
    if (sniffed && !(plain && !WRITTEN_AS_TEXT.has(sniffed.ext))) {
      found = sniffed
      dimensions = sniffed.dimensions
    }
    // A gzip file that opens into an SVG is an SVGZ. Only its first kilobytes are inflated.
    // And one that opens into a TAR is a TAR.GZ.
    if (found?.ext === 'gz') {
      const opened = (await gunzip(blob.slice(0, HEADER_BYTES), 64 * 1024)).bytes
      const inner = svgRoot(opened)
      if (inner) {
        found = { ext: 'svgz', mime: 'image/svg+xml' }
        dimensions = svgDimensions(inner)
      } else if (isTarHeader(opened)) {
        found = { ext: 'tgz', mime: 'application/gzip' }
        dimensions = null
      }
    }
    // Word, Excel and PowerPoint before 2007 all kept their files in the same container, which
    // is all the library can say. Which of them this is, is said by the streams inside.
    if (found?.ext === 'cfb') {
      const kind = await officeKind(blob)
      if (kind === 'xls') found = { ext: 'xls', mime: 'application/vnd.ms-excel' }
      else if (kind === 'doc') found = { ext: 'doc', mime: 'application/msword' }
      else if (kind === 'ppt') found = { ext: 'ppt', mime: 'application/vnd.ms-powerpoint' }
    }
    // A Kindle book of the newer kind opens exactly as the older does. The number of its
    // edition, in its first record, says which it is.
    if (found?.ext === 'mobi') {
      const view = new DataView(head.buffer, head.byteOffset, head.byteLength)
      const first = head.length >= 82 ? view.getUint32(78) : 0
      if (first > 0 && first + 40 <= head.length && view.getUint32(first + 36) >= 8) found = { ext: 'azw3', mime: 'application/vnd.amazon.ebook' }
    }
    // A Drafter package is a ZIP that says what it is in its first entry, as an EPUB does:
    // a file called "mimetype", stored as it is, holding the package's media type.
    if (found?.ext === 'zip' && isDrafter(head)) found = { ext: 'drafter', mime: DRAFTER }
    // The library says "tar.gz" for some of these by itself.
    if (found?.ext === 'tar.gz') found = { ext: 'tgz', mime: 'application/gzip' }
    // Plain text has no signature at all. What it holds is worked out from how it reads.
    // The library takes anything that opens with BEGIN:VCARD or BEGIN:VCALENDAR for one, text or
    // not, UTF-8 or not, and whatever follows on that line. Omsett's own reading of the text
    // decides those.
    if (found?.ext === 'vcf' || found?.ext === 'ics') found = undefined
    // The library calls anything that opens with an XML declaration "XML", which is as far as
    // it looks; some of those are subtitles.
    if (!found || found.ext === 'xml') {
      const text = sniffText(head, blob.size <= HEADER_BYTES, name)
      if (text) {
        found = text
        dimensions = null
      }
    }
    // A Mac icon is a list of pictures, and its list can run far past the first part of the
    // file. It is followed to the end, a few bytes at each stop, to learn the size of the picture
    // that would be converted.
    if (found?.ext === 'icns') {
      const { best } = await readIcns(blob)
      dimensions = best ? { width: best.width, height: best.height } : null
    }
    if (!found) return { kind: 'unknown' }
    const format = formats.find((f) => f.detect.includes(found.ext))
    if (!format) return { kind: 'unregistered', ext: found.ext, mime: found.mime }
    return {
      kind: 'known',
      format,
      ext: found.ext,
      mime: found.mime,
      dimensions: dimensions !== undefined ? dimensions : root ? svgDimensions(root) : readDimensions(found.ext, head),
    }
  } catch {
    return { kind: 'unknown' }
  }
}

/** True when the file's name claims a different format than its contents. */
export function nameDisagrees(fileName: string, format: Format): boolean {
  const dot = fileName.lastIndexOf('.')
  if (dot < 0) return false
  return !format.extensions.includes(fileName.slice(dot + 1).toLowerCase())
}
