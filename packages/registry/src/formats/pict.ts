import type { Format } from '../types'

export const pict: Format = {
  id: 'pict',
  name: 'PICT',
  category: 'image',
  extensions: ['pict', 'pct'],
  mime: ['image/x-pict'],
  detect: ['pict'],
  explain:
    'PICT was the picture format of the Macintosh before Mac OS X, found in old documents and archives. Current software mostly cannot open it.',
  lossy: 'never',
  traits: ['full-color'],
  readOnly: 'PICT can be read but not written',
}
