import type { Format } from '../types'

export const arw: Format = {
  id: 'arw',
  name: 'Sony ARW',
  category: 'image',
  extensions: ['arw'],
  mime: ['image/x-sony-arw'],
  detect: ['arw'],
  explain:
    'ARW is the raw file of Sony cameras: what the sensor recorded, before the camera made a picture of it. Omsett develops it with standard settings, the right way up, so colours and brightness may differ a little from what the camera or a photo editor would show.',
  lossy: 'optional',
  traits: ['metadata', 'full-color'],
  readOnly: 'Sony ARW can be read but not written',
}
