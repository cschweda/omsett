import type { Format } from '../types'

export const mediawiki: Format = {
  id: 'mediawiki',
  name: 'MediaWiki',
  category: 'text',
  extensions: ['mediawiki', 'wiki'],
  mime: ['text/x-wiki'],
  detect: ['mediawiki'],
  explain:
    'MediaWiki is the markup Wikipedia pages are written in. Converting it to a web page, a Word document, Markdown or a PDF keeps its headings, lists, tables and links; a document of another kind can become wiki text to paste into a page. Templates are not filled in: there is no wiki here to fill them from.',
  lossy: 'never',
  traits: [],
}
