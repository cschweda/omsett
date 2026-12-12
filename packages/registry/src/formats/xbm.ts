import type { Format } from '../types'

export const xbm: Format = {
  id: 'xbm',
  name: 'X BitMap',
  category: 'image',
  extensions: ['xbm'],
  mime: ['image/x-xbitmap'],
  detect: ['xbm'],
  explain:
    'An X BitMap is a picture in black and white only, written out as a few lines of C program text. It comes from the X Window System on Unix, where it was used for icons and cursors.',
  lossy: 'never',
  traits: [],
  readOnly: 'X BitMap can be read but not written',
}
