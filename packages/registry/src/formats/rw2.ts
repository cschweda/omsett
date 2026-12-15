import type { Format } from '../types'

export const rw2: Format = {
  id: 'rw2',
  name: 'Panasonic RW2',
  category: 'image',
  extensions: ['rw2', 'rwl'],
  mime: ['image/x-panasonic-rw2'],
  detect: ['rw2'],
  explain:
    'RW2 is the raw file of Panasonic cameras, and of the Leica cameras made with them (as RWL): what the sensor recorded, before the camera made a picture of it. Omsett develops it with standard settings, the right way up, so colours and brightness may differ a little from what the camera or a photo editor would show.',
  lossy: 'optional',
  traits: ['metadata', 'full-color'],
  readOnly: 'Panasonic RW2 can be read but not written',
}
