import type { Format } from '../types'

export const tikiwiki: Format = {
  id: 'tikiwiki',
  name: 'Tiki',
  category: 'text',
  extensions: ['tiki', 'tikiwiki'],
  mime: ['text/x-tikiwiki'],
  detect: ['tikiwiki'],
  explain:
    'Tiki markup is what pages of a Tiki Wiki site are written in. Converting it keeps its headings, lists, tables and links.',
  lossy: 'never',
  traits: [],
  readOnly: 'Tiki markup can be read but not written yet',
}
