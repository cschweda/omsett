import type { Format } from '../types'

export const nef: Format = {
  id: 'nef',
  name: 'Nikon NEF',
  category: 'image',
  extensions: ['nef', 'nrw'],
  mime: ['image/x-nikon-nef'],
  detect: ['nef'],
  explain:
    'NEF is the raw file of Nikon cameras: what the sensor recorded, before the camera made a picture of it. Omsett develops it with standard settings, the right way up, so colours and brightness may differ a little from what the camera or a photo editor would show.',
  lossy: 'optional',
  traits: ['metadata', 'full-color'],
  readOnly: 'Nikon NEF can be read but not written',
}
