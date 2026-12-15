import type { Format } from '../types'

export const viff: Format = {
  id: 'viff',
  name: 'VIFF',
  category: 'image',
  extensions: ['viff', 'xv'],
  mime: ['image/x-viff'],
  detect: ['viff'],
  explain:
    'VIFF is the picture format of Khoros, a suite of image-processing software used in research in the 1990s.',
  lossy: 'never',
  traits: ['full-color'],
  readOnly: 'VIFF can be read but not written',
}
