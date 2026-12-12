import type { Format } from '../types'

export const textile: Format = {
  id: 'textile',
  name: 'Textile',
  category: 'text',
  extensions: ['textile'],
  mime: ['text/x-textile'],
  detect: ['textile'],
  explain:
    'Textile is plain text with marks for structure, an older cousin of Markdown that Redmine and some other systems still use. Converting it keeps its headings, lists, tables and links.',
  lossy: 'never',
  traits: [],
  readOnly: 'Textile can be read but not written yet',
}
