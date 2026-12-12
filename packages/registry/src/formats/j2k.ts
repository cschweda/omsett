import type { Format } from '../types'

export const j2k: Format = {
  id: 'j2k',
  name: 'JPEG 2000 codestream',
  category: 'image',
  extensions: ['j2k', 'j2c', 'jpc'],
  mime: ['image/x-jp2-codestream'],
  detect: ['j2c'],
  explain:
    'A JPEG 2000 codestream is a JPEG 2000 picture without the wrapper a .jp2 file puts round it. Cameras, scanners, medical and mapping systems write it. Little ordinary software opens it.',
  lossy: 'never',
  traits: ['full-color'],
}
