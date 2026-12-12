import type { Format } from '../types'

export const docbook: Format = {
  id: 'docbook',
  name: 'DocBook',
  category: 'text',
  extensions: ['dbk', 'docbook'],
  mime: ['application/docbook+xml'],
  detect: ['docbook'],
  explain:
    'DocBook is an XML format for technical books and manuals, where every part is marked as what it is: a chapter, a warning, a command. Converting it keeps its headings, lists, tables and links; a document of another kind can become one.',
  lossy: 'never',
  traits: [],
}
