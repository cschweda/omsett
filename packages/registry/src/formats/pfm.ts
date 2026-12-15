import type { Format } from '../types'

export const pfm: Format = {
  id: 'pfm',
  name: 'Portable FloatMap',
  category: 'image',
  extensions: ['pfm'],
  mime: ['image/x-portable-floatmap'],
  detect: ['pfm'],
  explain:
    'A Portable FloatMap stores each colour as a floating-point number, so it can hold light far brighter and darker than a screen shows. Researchers and 3D tools write it. Converted to an ordinary format, the brightest and darkest parts are cut to what a screen shows.',
  lossy: 'never',
  traits: ['full-color'],
}
