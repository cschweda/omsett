import type { Format } from '../types'

export const org: Format = {
  id: 'org',
  name: 'Org',
  category: 'text',
  extensions: ['org'],
  mime: ['text/org', 'text/x-org'],
  detect: ['org'],
  explain:
    'Org is the plain-text format of Emacs Org mode: outlines, notes and documents in one file. Converting it keeps its headings, lists, tables and links.',
  lossy: 'never',
  traits: [],
  readOnly: 'Org can be read but not written yet',
}
