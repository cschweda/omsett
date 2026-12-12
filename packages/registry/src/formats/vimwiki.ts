import type { Format } from '../types'

export const vimwiki: Format = {
  id: 'vimwiki',
  name: 'Vimwiki',
  category: 'text',
  extensions: ['vimwiki'],
  mime: ['text/x-vimwiki'],
  detect: ['vimwiki'],
  explain:
    'Vimwiki is the markup of the personal wiki kept inside the Vim editor. Converting it keeps its headings, lists, tables and links.',
  lossy: 'never',
  traits: [],
  readOnly: 'Vimwiki can be read but not written yet',
}
