import type { Format } from '../types'

export const opml: Format = {
  id: 'opml',
  name: 'OPML',
  category: 'text',
  extensions: ['opml'],
  mime: ['text/x-opml', 'text/x-opml+xml'],
  detect: ['opml'],
  explain:
    'OPML is an outline: headings inside headings, each with a note. Outliners and mind-mapping programs save and open it. An outline becomes a document with its headings in order; a document becomes an outline of its headings, with the text under each as its note.',
  lossy: 'never',
  traits: [],
}
