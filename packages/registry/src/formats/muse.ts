import type { Format } from '../types'

export const muse: Format = {
  id: 'muse',
  name: 'Muse',
  category: 'text',
  extensions: ['muse'],
  mime: ['text/x-muse'],
  detect: ['muse'],
  explain:
    'Muse is the plain-text markup of Emacs Muse and of Amusewiki, used to write books and articles. Converting it keeps its headings, lists, tables and links.',
  lossy: 'never',
  traits: [],
  readOnly: 'Muse can be read but not written yet',
}
