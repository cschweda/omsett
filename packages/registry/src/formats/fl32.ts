import type { Format } from '../types'

export const fl32: Format = {
  id: 'fl32',
  name: 'FL32',
  category: 'image',
  extensions: ['fl32'],
  mime: ['image/x-fl32'],
  detect: ['fl32'],
  explain:
    "FL32 is FilmLight's format for a picture in floating-point numbers, used in colour grading for film.",
  lossy: 'never',
  traits: ['full-color'],
  readOnly: 'FL32 can be read but not written',
}
