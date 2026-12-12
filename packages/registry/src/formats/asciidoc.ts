import type { Format } from '../types'

export const asciidoc: Format = {
  id: 'asciidoc',
  name: 'AsciiDoc',
  category: 'text',
  extensions: ['adoc', 'asciidoc'],
  mime: ['text/asciidoc', 'text/x-asciidoc'],
  detect: ['asciidoc'],
  explain:
    'AsciiDoc is plain text with marks for structure, used for technical manuals and books. Converting it keeps its headings, lists, tables and links; a document of another kind can become one.',
  lossy: 'never',
  traits: [],
}
