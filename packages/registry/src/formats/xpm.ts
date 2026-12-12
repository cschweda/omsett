import type { Format } from '../types'

export const xpm: Format = {
  id: 'xpm',
  name: 'X PixMap',
  category: 'image',
  extensions: ['xpm'],
  mime: ['image/x-xpixmap'],
  detect: ['xpm'],
  explain:
    'An X PixMap is a small colour picture written out as C program text, each letter standing for a colour. It comes from the X Window System on Unix, where it is used for icons. A pixel in it is there or not there, with nothing in between.',
  lossy: 'never',
  traits: [],
}
