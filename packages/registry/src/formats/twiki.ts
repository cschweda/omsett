import type { Format } from '../types'

export const twiki: Format = {
  id: 'twiki',
  name: 'TWiki',
  category: 'text',
  extensions: ['twiki'],
  mime: ['text/x-twiki'],
  detect: ['twiki'],
  explain:
    'TWiki markup is what pages of a TWiki or Foswiki site are written in. Converting it keeps its headings, lists, tables and links.',
  lossy: 'never',
  traits: [],
  readOnly: 'TWiki markup can be read but not written yet',
}
