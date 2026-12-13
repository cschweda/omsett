// Every conversion the registry offers, in every browser: a real file of each format, converted
// to each other format, and the result checked from its bytes.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { detect } from '@omsett/detect'
import { deriveEdges, formatById, registry, writtenSize } from '@omsett/registry'
import { expect, test } from '@playwright/test'
import { choose, describeDownload, open } from './helpers'

/** The size each fetched camera raw sample develops into, which its header does not state. */
const DEVELOPS = new Map(
  (JSON.parse(readFileSync(new URL('../fixtures/_fetched/samples.json', import.meta.url), 'utf8')) as Array<{ format: string; develops: { width: number; height: number } }>).map(
    (sample) => [sample.format, sample.develops],
  ),
)

const samples: Record<string, string> = {
  png: 'png/sample.png',
  apng: 'apng/sample.png',
  jpeg: 'jpeg/sample.jpg',
  webp: 'webp/sample.webp',
  gif: 'gif/sample.gif',
  tiff: 'tiff/sample.tiff',
  avif: 'avif/sample.avif',
  jxl: 'jxl/sample.jxl',
  heic: 'heic/sample.heic',
  svg: 'svg/sample.svg',
  bmp: 'bmp/sample.bmp',
  qoi: 'qoi/sample.qoi',
  psd: 'psd/sample.psd',
  ico: 'ico/sample.ico',
  psb: 'psb/sample.psb',
  cur: 'cur/sample.cur',
  icns: 'icns/sample.icns',
  dds: 'dds/sample.dds',
  fits: 'fits/sample.fits',
  dcm: 'dcm/sample.dcm',
  dng: 'dng/sample.dng',
  jp2: 'jp2/sample.jp2',
  tga: 'tga/sample.tga',
  pnm: 'pnm/sample.ppm',
  pcx: 'pcx/sample.pcx',
  sgi: 'sgi/sample.sgi',
  ras: 'ras/sample.ras',
  hdr: 'hdr/sample.hdr',
  exr: 'exr/sample.exr',
  svgz: 'svgz/sample.svgz',
  dpx: 'dpx/sample.dpx',
  cin: 'cin/sample.cin',
  j2k: 'j2k/sample.j2k',
  farbfeld: 'farbfeld/sample.ff',
  pfm: 'pfm/sample.pfm',
  xpm: 'xpm/sample.xpm',
  xbm: 'xbm/sample.xbm',
  pict: 'pict/sample.pict',
  miff: 'miff/sample.miff',
  jng: 'jng/sample.jng',
  dcx: 'dcx/sample.dcx',
  viff: 'viff/sample.viff',
  vicar: 'vicar/sample.vicar',
  pgx: 'pgx/sample.pgx',
  fl32: 'fl32/sample.fl32',
  cr2: 'cr2/sample.cr2',
  cr3: 'cr3/sample.cr3',
  crw: 'crw/sample.crw',
  nef: 'nef/sample.nef',
  arw: 'arw/sample.arw',
  raf: 'raf/sample.raf',
  orf: 'orf/sample.orf',
  rw2: 'rw2/sample.rw2',
  json: 'json/sample.json',
  jsonl: 'jsonl/sample.jsonl',
  yaml: 'yaml/sample.yaml',
  toml: 'toml/sample.toml',
  xml: 'xml/sample.xml',
  csv: 'csv/sample.csv',
  tsv: 'tsv/sample.tsv',
  xlsx: 'xlsx/sample.xlsx',
  xls: 'xls/sample.xls',
  ods: 'ods/sample.ods',
  vcf: 'vcf/sample.vcf',
  ics: 'ics/sample.ics',
  srt: 'srt/sample.srt',
  vtt: 'vtt/sample.vtt',
  ass: 'ass/sample.ass',
  ssa: 'ssa/sample.ssa',
  sbv: 'sbv/sample.sbv',
  lrc: 'lrc/sample.lrc',
  ttml: 'ttml/sample.ttml',
  smi: 'smi/sample.smi',
  rst: 'rst/sample.rst',
  latex: 'latex/sample.tex',
  org: 'org/sample.org',
  asciidoc: 'asciidoc/sample.adoc',
  mediawiki: 'mediawiki/sample.mediawiki',
  textile: 'textile/sample.textile',
  djot: 'djot/sample.dj',
  dokuwiki: 'dokuwiki/sample.dokuwiki',
  jira: 'jira/sample.jira',
  muse: 'muse/sample.muse',
  man: 'man/sample.man',
  docbook: 'docbook/sample.dbk',
  jats: 'jats/sample.jats',
  opml: 'opml/sample.opml',
  ipynb: 'ipynb/sample.ipynb',
  creole: 'creole/sample.creole',
  t2t: 't2t/sample.t2t',
  twiki: 'twiki/sample.twiki',
  tikiwiki: 'tikiwiki/sample.tiki',
  vimwiki: 'vimwiki/sample.vimwiki',
  pod: 'pod/sample.pod',
  microdvd: 'microdvd/sample.sub',
  md: 'md/sample.md',
  html: 'html/sample.html',
  docx: 'docx/sample.docx',
  doc: 'doc/sample.doc',
  ppt: 'ppt/sample.ppt',
  odt: 'odt/sample.odt',
  odp: 'odp/sample.odp',
  rtf: 'rtf/sample.rtf',
  m4a: 'm4a/sample.m4a',
  aac: 'aac/sample.aac',
  ac3: 'ac3/sample.ac3',
  wma: 'wma/sample.wma',
  ogg: 'ogg/sample.ogg',
  opus: 'opus/sample.opus',
  wv: 'wv/sample.wv',
  tta: 'tta/sample.tta',
  w64: 'w64/sample.w64',
  txt: 'txt/sample.txt',
  pptx: 'pptx/sample.pptx',
  pdf: 'pdf/sample.pdf',
  fountain: 'fountain/sample.fountain',
  fdx: 'fdx/sample.fdx',
  drafter: 'drafter/sample.drafter',
  ttf: 'ttf/sample.ttf',
  otf: 'otf/sample.otf',
  woff: 'woff/sample.woff',
  woff2: 'woff2/sample.woff2',
  zip: 'zip/sample.zip',
  mp3: 'mp3/sample.mp3',
  azw3: 'azw3/sample.azw3',
  epub: 'epub/sample.epub',
  mobi: 'mobi/sample.mobi',
  wav: 'wav/sample.wav',
  flac: 'flac/sample.flac',
  aiff: 'aiff/sample.aiff',
  au: 'au/sample.au',
  tar: 'tar/sample.tar',
  tgz: 'tgz/sample.tar.gz',
}
// A web font unwraps to TTF or to OTF, whichever its letters are drawn as. The usual samples
// hold TrueType outlines; unwrapping to OTF needs one that holds PostScript outlines.
const particular: Record<string, string> = {
  'woff>otf': 'woff/postscript.woff',
  'woff2>otf': 'woff2/postscript.woff2',
  // A calendar is made from rows that are events, which the usual samples (people) are not.
  'json>ics': 'json/events.json',
  'jsonl>ics': 'jsonl/events.jsonl',
  'yaml>ics': 'yaml/events.yaml',
  'toml>ics': 'toml/events.toml',
  'xml>ics': 'xml/events.xml',
  'csv>ics': 'csv/events.csv',
  'tsv>ics': 'tsv/events.tsv',
  'xlsx>ics': 'xlsx/events.xlsx',
  'xls>ics': 'xls/events.xls',
  'ods>ics': 'ods/events.ods',
}
const path = (id: string, to?: string) =>
  fileURLToPath(new URL(`../fixtures/${particular[`${id}>${to}`] ?? samples[id]}`, import.meta.url))

test('there is a sample for every format that can be read', () => {
  const readable = new Set(registry.capabilities.flatMap((c) => c.reads))
  // A format that is switched off is not in the registry, and needs no sample while it is.
  const expected = Object.keys(samples).filter((id) => formatById(registry, id))
  expect([...readable].sort()).toEqual(expected.sort())
})

for (const edge of deriveEdges(registry).edges) {
  const from = formatById(registry, edge.from)!
  const to = formatById(registry, edge.to)!
  // A PDF's pages become one picture each, at a size of their own: tested in pdf-pages.spec.ts.
  if (from.category === 'pdf' && to.category === 'image') continue

  test(`${from.name} → ${to.name}`, async ({ page }) => {
    const source = await detect(new Blob([readFileSync(path(from.id, to.id))]), registry.formats)
    await open(page)
    await page.locator('#file-input').setInputFiles(path(from.id, to.id))
    await choose(page, to.id)
    await page.getByTestId('convert').click()
    const link = page.getByTestId('download')
    await expect(link).toBeVisible({ timeout: 30_000 })

    const output = await describeDownload(page, () => link.click())
    expect(output.found.kind === 'known' && output.found.format.id, 'the output is the format asked for').toBe(to.id)
    // An icon is the one thing written at another size, and the registry says which.
    expect(output.found.kind === 'known' && output.found.dimensions, 'at the size of the original').toEqual(
      // A camera raw file states no size of its own: that sample is held to the one written down for it.
      writtenSize(edge.candidates[0]!.defaultOptions, (source.kind === 'known' ? source.dimensions : null) ?? DEVELOPS.get(from.id) ?? null),
    )
    expect(output.name).toMatch(new RegExp(`\\.${to.extensions[0]}$`))
    // Only an engine the registry names for this pair may have done it.
    const engine = await page.locator('.result-card').getAttribute('data-engine')
    expect(edge.candidates.map((c) => c.engine)).toContain(engine)
  })
}

test('a HEIC photograph becomes a JPEG in two steps: decoded to PNG, then encoded', async ({ page }) => {
  test.skip(!formatById(registry, 'heic'), 'HEIC is switched off')
  await open(page)
  await page.locator('#file-input').setInputFiles(path('heic'))
  await expect(page.locator('.file-card')).toContainText('HEIC')
  await expect(page.locator('.file-card')).toContainText('320 × 200')
  // Nothing is written as HEIC, and the picker says so.
  await choose(page, 'jpeg')
  await page.getByTestId('convert').click()
  const link = page.getByTestId('download')
  await expect(link).toBeVisible({ timeout: 30_000 })
  const output = await describeDownload(page, () => link.click())
  expect(output.found).toMatchObject({ kind: 'known', dimensions: { width: 320, height: 200 } })
  expect(output.found.kind === 'known' && output.found.format.id).toBe('jpeg')
  expect(output.name).toBe('sample.jpg')
})

test('a photograph becomes an icon in two steps, square, and the result says what sizes it holds', async ({ page }) => {
  await open(page)
  await page.locator('#file-input').setInputFiles(path('jpeg'))
  await choose(page, 'ico')
  await page.getByTestId('convert').click()
  const link = page.getByTestId('download')
  await expect(link).toBeVisible({ timeout: 30_000 })
  await expect(page.locator('.result-card')).toContainText('The file holds the picture at')
  const output = await describeDownload(page, () => link.click())
  expect(output.found.kind === 'known' && output.found.format.id).toBe('ico')
  // The largest picture in it is square, and no larger than the photograph was.
  const source = await detect(new Blob([readFileSync(path('jpeg'))]), registry.formats)
  const longest = source.kind === 'known' && source.dimensions ? Math.max(source.dimensions.width, source.dimensions.height) : 0
  const side = Math.min(256, longest)
  expect(output.found).toMatchObject({ dimensions: { width: side, height: side } })
  expect(output.bytes.readUInt16LE(4), 'more than one size').toBeGreaterThan(1)
  expect(output.name).toBe('sample.ico')
})
