import type { Format } from '../types'

export const cr2: Format = {
  id: 'cr2',
  name: 'Canon CR2',
  category: 'image',
  extensions: ['cr2'],
  mime: ['image/x-canon-cr2'],
  detect: ['cr2'],
  explain:
    'CR2 is the raw file of Canon cameras made from 2004 to about 2018: what the sensor recorded, before the camera made a picture of it. Omsett develops it with standard settings, the right way up, so colours and brightness may differ a little from what the camera or a photo editor would show.',
  lossy: 'optional',
  traits: ['metadata', 'full-color'],
  readOnly: 'Canon CR2 can be read but not written',
}
