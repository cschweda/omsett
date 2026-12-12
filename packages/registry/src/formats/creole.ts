import type { Format } from '../types'

export const creole: Format = {
  id: 'creole',
  name: 'Creole',
  category: 'text',
  extensions: ['creole'],
  mime: ['text/x-creole'],
  detect: ['creole'],
  explain:
    'Creole is a wiki markup meant to be the same on every wiki. Converting it to a web page, a Word document, Markdown or a PDF keeps its headings, lists, tables and links.',
  lossy: 'never',
  traits: [],
  readOnly: 'Creole can be read but not written yet',
}
