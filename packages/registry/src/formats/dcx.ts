import type { Format } from '../types'

export const dcx: Format = {
  id: 'dcx',
  name: 'DCX',
  category: 'image',
  extensions: ['dcx'],
  mime: ['image/x-dcx'],
  detect: ['dcx'],
  explain:
    'DCX is several PCX pictures in one file, written by fax software of the 1990s: one page of a fax to a picture. Omsett reads the first page.',
  lossy: 'never',
  traits: ['multi-page', 'full-color'],
  readOnly: 'DCX can be read but not written',
}
