import type { Format } from '../types'

export const dokuwiki: Format = {
  id: 'dokuwiki',
  name: 'DokuWiki',
  category: 'text',
  extensions: ['dokuwiki'],
  mime: ['text/x-dokuwiki'],
  detect: ['dokuwiki'],
  explain:
    'DokuWiki markup is what pages of a DokuWiki site are written in. Converting it keeps its headings, lists, tables and links.',
  lossy: 'never',
  traits: [],
  readOnly: 'DokuWiki markup can be read but not written yet',
}
