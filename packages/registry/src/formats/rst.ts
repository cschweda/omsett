import type { Format } from '../types'

export const rst: Format = {
  id: 'rst',
  name: 'reStructuredText',
  category: 'text',
  extensions: ['rst', 'rest'],
  mime: ['text/x-rst'],
  detect: ['rst'],
  explain:
    'reStructuredText is plain text with marks for structure, like Markdown, and is what most Python projects write their documentation in. Converting it to a web page, a Word document, Markdown or a PDF keeps its headings, lists, tables and links; a document of any of those kinds can become one.',
  lossy: 'never',
  traits: [],
}
