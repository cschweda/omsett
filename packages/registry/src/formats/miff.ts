import type { Format } from '../types'

export const miff: Format = {
  id: 'miff',
  name: 'MIFF',
  category: 'image',
  extensions: ['miff'],
  mime: ['image/x-miff'],
  detect: ['miff'],
  explain:
    "MIFF is ImageMagick's own picture format, written by that program to keep everything it knows about a picture. Nothing else opens it.",
  lossy: 'never',
  traits: ['alpha', 'full-color'],
  readOnly: 'MIFF can be read but not written',
}
