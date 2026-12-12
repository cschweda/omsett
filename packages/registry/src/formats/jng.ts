import type { Format } from '../types'

export const jng: Format = {
  id: 'jng',
  name: 'JNG',
  category: 'image',
  extensions: ['jng'],
  mime: ['image/x-jng'],
  detect: ['jng'],
  explain:
    "JNG is a JPEG picture inside PNG's kind of wrapper, which lets a photograph have transparency. It never came into wide use.",
  lossy: 'never',
  traits: ['alpha', 'full-color'],
  readOnly: 'JNG can be read but not written',
}
