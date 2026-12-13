import type { Format } from '../types'

export const cr3: Format = {
  id: 'cr3',
  name: 'Canon CR3',
  category: 'image',
  extensions: ['cr3'],
  mime: ['image/x-canon-cr3'],
  detect: ['cr3'],
  explain:
    'CR3 is the raw file of Canon cameras made since 2018: what the sensor recorded, before the camera made a picture of it. Omsett develops it with standard settings, the right way up, so colours and brightness may differ a little from what the camera or a photo editor would show.',
  lossy: 'optional',
  traits: ['metadata', 'full-color'],
  readOnly: 'Canon CR3 can be read but not written',
}
