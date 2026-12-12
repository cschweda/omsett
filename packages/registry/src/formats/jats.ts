import type { Format } from '../types'

export const jats: Format = {
  id: 'jats',
  name: 'JATS',
  category: 'text',
  extensions: ['jats'],
  mime: ['application/jats+xml'],
  detect: ['jats'],
  explain:
    'JATS is the XML format journals and archives such as PubMed Central keep articles in. Converting it to a web page, a Word document, Markdown or a PDF keeps its headings, lists, tables and links; a document of another kind can become one.',
  lossy: 'never',
  traits: [],
}
