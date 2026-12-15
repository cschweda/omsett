import type { Format } from '../types'

export const crw: Format = {
  id: 'crw',
  name: 'Canon CRW',
  category: 'image',
  extensions: ['crw'],
  mime: ['image/x-canon-crw'],
  detect: ['crw'],
  explain:
    "CRW is the raw file of Canon's first digital cameras, from 2000 to about 2004: what the sensor recorded, before the camera made a picture of it. Omsett develops it with standard settings, the right way up, so colours and brightness may differ a little from what the camera or a photo editor would show.",
  lossy: 'optional',
  traits: ['metadata', 'full-color'],
  readOnly: 'Canon CRW can be read but not written',
}
