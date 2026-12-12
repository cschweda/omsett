import type { Format } from '../types'

export const pod: Format = {
  id: 'pod',
  name: 'POD',
  category: 'text',
  extensions: ['pod'],
  mime: ['text/x-pod'],
  detect: ['pod'],
  explain:
    'POD is Plain Old Documentation: how the manuals of Perl programs are written. Converting it to a web page, Markdown or a PDF keeps its headings, lists and links.',
  lossy: 'never',
  traits: [],
  readOnly: 'POD can be read but not written yet',
}
