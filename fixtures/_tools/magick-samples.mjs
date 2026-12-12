// The samples no command-line tool on a Mac writes: a cursor, a DirectDraw surface, a FITS
// picture and a large-document Photoshop file. Uses the same ImageMagick build the app ships.
//     node magick-samples.mjs PATTERN.png OPAQUE.png SMALL.png OUTDIR
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const [pattern, opaque, small, outDir] = process.argv.slice(2)
const here = dirname(fileURLToPath(import.meta.url))
const require = createRequire(join(here, '..', '..', 'packages', 'engines', 'package.json'))
const { initializeImageMagick, ImageMagick } = require('@imagemagick/magick-wasm')
await initializeImageMagick(await readFile(require.resolve('@imagemagick/magick-wasm/magick.wasm')))

async function save(source, coder, file, mend = (bytes) => bytes, width = 0) {
  const made = ImageMagick.read(new Uint8Array(await readFile(source)), 'PNG', (image) => {
    image.strip()
    if (width) image.resize(width, 0)
    return image.write(coder, (data) => data.slice())
  })
  await mkdir(dirname(join(outDir, file)), { recursive: true })
  await writeFile(join(outDir, file), mend(made))
}

// ImageMagick writes a cursor with an icon's type. A cursor says 2, and where an icon gives
// planes and depth it gives the point that does the clicking: here 4 across, 4 down.
await save(small, 'CUR', 'cur/sample.cur', (bytes) => {
  bytes.set([2, 0], 2)
  bytes.set([4, 0, 4, 0], 10)
  return bytes
})
await save(pattern, 'DDS', 'dds/sample.dds')
await save(opaque, 'FITS', 'fits/sample.fits')
await save(pattern, 'PSB', 'psb/sample.psb')
// Formats of film, of X Window and of ImageMagick itself, which ffmpeg does not write.
// The two that store sixteen or thirty-two bits a channel are made half-size.
await save(opaque, 'XPM', 'xpm/sample.xpm')
await save(opaque, 'CIN', 'cin/sample.cin')
await save(pattern, 'FARBFELD', 'farbfeld/sample.ff', undefined, 160)
await save(pattern, 'MIFF', 'miff/sample.miff')
await save(opaque, 'VIFF', 'viff/sample.viff')
await save(opaque, 'VICAR', 'vicar/sample.vicar')
await save(opaque, 'DCX', 'dcx/sample.dcx')
await save(opaque, 'JNG', 'jng/sample.jng')
await save(opaque, 'PGX', 'pgx/sample.pgx')
await save(opaque, 'FL32', 'fl32/sample.fl32', undefined, 160)
await save(opaque, 'PICT', 'pict/sample.pict')
await save(opaque, 'J2K', 'j2k/sample.j2k')
process.exit(0)
