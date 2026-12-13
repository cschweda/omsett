// Samples too large to keep in the repository: camera raw files, each several megabytes and
// none of them smaller for being packed. fixtures/_fetched/samples.json names each one, where
// it is published and the SHA-256 it must have. This fetches those that are missing, refuses
// any whose bytes are not the ones named, and makes the trap files that are cut from them.
// Nothing is fetched that is already here and right, so a second run asks the network nothing.
//     node fixtures/_tools/fetch-samples.mjs            fetch what is missing, make the traps
//     node fixtures/_tools/fetch-samples.mjs --offline  only check; fail if anything is missing
import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const fixtures = join(dirname(fileURLToPath(import.meta.url)), '..')
const offline = process.argv.includes('--offline')
const samples = JSON.parse(await readFile(join(fixtures, '_fetched', 'samples.json'), 'utf8'))
const payload = await readFile(join(fixtures, '_fetched', 'payload.txt'))
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex')
const existing = async (path) => readFile(path).catch(() => null)

async function fetched(sample) {
  const path = join(fixtures, sample.file)
  const have = await existing(path)
  if (have && sha256(have) === sample.sha256) return have
  // Where a place to keep fetched files between runs is named, it is looked in first. What is
  // found there is held to the same SHA-256 as what comes from the network.
  const kept = process.env.OMSETT_SAMPLES_CACHE && join(resolve(fixtures, '..', process.env.OMSETT_SAMPLES_CACHE), sample.sha256)
  const saved = kept ? await existing(kept) : null
  if (saved && sha256(saved) === sample.sha256) {
    await mkdir(dirname(path), { recursive: true })
    await writeFile(path, saved)
    return saved
  }
  if (offline) throw new Error(`${sample.file} is ${have ? 'not the file samples.json names' : 'missing'}. Run: pnpm samples:fetch`)
  const response = await fetch(sample.url, { headers: { 'user-agent': 'omsett-fixtures' }, redirect: 'follow' })
  if (!response.ok) throw new Error(`${sample.url} answered ${response.status}`)
  const bytes = new Uint8Array(await response.arrayBuffer())
  // The address is somebody else's server. Only the bytes named in samples.json are accepted.
  if (bytes.length !== sample.bytes || sha256(bytes) !== sample.sha256) {
    throw new Error(`${sample.url} did not give the file samples.json names (${bytes.length} bytes, SHA-256 ${sha256(bytes)})`)
  }
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, bytes)
  if (kept) {
    await mkdir(dirname(kept), { recursive: true })
    await writeFile(kept, bytes)
  }
  console.log(`fetched ${sample.file} (${sample.camera}, ${(bytes.length / 1048576).toFixed(1)} MB)`)
  return bytes
}

/** Where in a TIFF's first list an entry's value is, for an entry holding text. */
function textOf(bytes, wanted) {
  const little = bytes[0] === 0x49 && bytes[1] === 0x49
  if (!little && !(bytes[0] === 0x4D && bytes[1] === 0x4D)) return null
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const at = view.getUint32(4, little)
  if (at + 2 > bytes.length) return null
  for (let i = 0; i < view.getUint16(at, little); i++) {
    const entry = at + 2 + i * 12
    if (view.getUint16(entry, little) !== wanted || view.getUint16(entry + 2, little) !== 2) continue
    const count = view.getUint32(entry + 4, little)
    return count > 4 ? { at: view.getUint32(entry + 8, little), room: count - 1 } : null
  }
  return null
}

/** The first list's entry with this number, in a TIFF whose numbers are written low byte first. */
function entryOf(bytes, wanted) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const at = view.getUint32(4, true)
  for (let i = 0; i < view.getUint16(at, true); i++) if (view.getUint16(at + 2 + i * 12, true) === wanted) return at + 2 + i * 12
  throw new Error(`no entry ${wanted}`)
}

/**
 * The traps cut from a sample. fixtures/_tools/make-traps.py writes the entry for each in the
 * manifest, with what must happen to it; the two lists are held together by a test.
 */
const TRAPS = {
  // Cut off halfway through.
  truncated: (bytes) => bytes.slice(0, bytes.length >> 1),
  // The payload where the file keeps words (the program that wrote it, the date, the
  // photographer, a description, the copyright), as much as each has room for, and whole after
  // the last byte. The camera's maker and model are left alone: the picture cannot be developed
  // without them.
  code: (bytes) => {
    // Canon's first raw format is read from its last bytes backwards, so nothing can follow
    // them. Its words are the camera's name and its firmware's: the payload replaces the second.
    if (bytes[6] === 0x48 && bytes[7] === 0x45 && bytes[8] === 0x41 && bytes[9] === 0x50) {
      const out = bytes.slice()
      const at = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).indexOf('Firmware Version')
      if (at < 0) throw new Error('no firmware text to replace')
      let room = 0
      while (bytes[at + room] !== 0) room++
      out.set(payload.subarray(0, room), at)
      return out
    }
    const out = new Uint8Array(bytes.length + payload.length + 2)
    out.set(bytes)
    for (const tag of [270, 305, 306, 315, 33432]) {
      const text = textOf(bytes, tag)
      if (text && text.at + text.room <= bytes.length) out.set(payload.subarray(0, text.room), text.at)
    }
    out.set([0x0A], bytes.length)
    out.set(payload, bytes.length + 1)
    out.set([0x0A], bytes.length + 1 + payload.length)
    return out
  },
}
const ONLY = {
  // The last tenth missing: enough of the picture is there that a decoder fills in the rest.
  'cut-near-the-end.arw': (bytes) => bytes.slice(0, Math.floor(bytes.length * 0.9)),
  // Entry 45 says how the picture is packed. 6 is a packing no length is worked out for.
  'packing-omsett-cannot-check.rw2': (bytes) => {
    const out = bytes.slice()
    new DataView(out.buffer).setUint16(entryOf(out, 45) + 8, 6, true)
    return out
  },
}

let made = 0
for (const sample of samples) {
  const bytes = await fetched(sample)
  const ending = sample.file.split('.').pop()
  const traps = Object.entries(TRAPS).map(([name, cut]) => [`${name}.${ending}`, cut])
  traps.push(...Object.entries(ONLY).filter(([name]) => name.endsWith(`.${ending}`)))
  for (const [name, cut] of traps) {
    const path = join(fixtures, '_traps', name)
    const wanted = cut(bytes)
    const have = await existing(path)
    if (have && Buffer.compare(have, wanted) === 0) continue
    await writeFile(path, wanted)
    made++
  }
}
console.log(`${samples.length} fetched samples are here and are the files named${made ? `; ${made} trap files made from them` : ''}.`)
