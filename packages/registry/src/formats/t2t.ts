import type { Format } from '../types'

export const t2t: Format = {
  id: 't2t',
  name: 'txt2tags',
  category: 'text',
  extensions: ['t2t'],
  mime: ['text/x-txt2tags'],
  detect: ['t2t'],
  explain:
    'txt2tags is plain text with marks for structure, made to be turned into many other formats. Converting it keeps its headings, lists, tables and links.',
  lossy: 'never',
  traits: [],
  readOnly: 'txt2tags can be read but not written yet',
}
