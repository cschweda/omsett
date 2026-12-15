import type { Format } from '../types'

export const orf: Format = {
  id: 'orf',
  name: 'Olympus ORF',
  category: 'image',
  extensions: ['orf'],
  mime: ['image/x-olympus-orf'],
  detect: ['orf'],
  explain:
    'ORF is the raw file of Olympus cameras: what the sensor recorded, before the camera made a picture of it. Omsett develops it with standard settings, the right way up, so colours and brightness may differ a little from what the camera or a photo editor would show.',
  lossy: 'optional',
  traits: ['metadata', 'full-color'],
  readOnly: 'Olympus ORF can be read but not written',
}
