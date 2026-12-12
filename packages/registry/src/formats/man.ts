import type { Format } from '../types'

export const man: Format = {
  id: 'man',
  name: 'Man page',
  category: 'text',
  extensions: ['man', 'roff'],
  mime: ['text/troff', 'application/x-troff-man'],
  detect: ['man'],
  explain:
    'A man page is the manual of a command on Unix, Linux and macOS, written in the roff language. Converting one to a web page, Markdown or a PDF makes it readable anywhere; a document of another kind can become one.',
  lossy: 'never',
  traits: [],
}
