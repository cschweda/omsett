import type { Format } from '../types'

export const djot: Format = {
  id: 'djot',
  name: 'Djot',
  category: 'text',
  extensions: ['dj', 'djot'],
  mime: ['text/x-djot'],
  detect: ['djot'],
  explain:
    'Djot is a newer plain-text markup from the author of Pandoc: much like Markdown, with stricter rules. Converting it keeps its headings, lists, tables and links; a document of another kind can become one.',
  lossy: 'never',
  traits: [],
}
