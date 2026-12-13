import type { Format } from '../types'

export const raf: Format = {
  id: 'raf',
  name: 'Fujifilm RAF',
  category: 'image',
  extensions: ['raf'],
  mime: ['image/x-fujifilm-raf'],
  detect: ['raf'],
  explain:
    'RAF is the raw file of Fujifilm cameras: what the sensor recorded, before the camera made a picture of it. Omsett develops it with standard settings, the right way up, so colours and brightness may differ a little from what the camera or a photo editor would show.',
  lossy: 'optional',
  traits: ['metadata', 'full-color'],
  readOnly: 'Fujifilm RAF can be read but not written',
}
