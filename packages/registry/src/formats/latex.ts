import type { Format } from '../types'

export const latex: Format = {
  id: 'latex',
  name: 'LaTeX',
  category: 'text',
  extensions: ['tex', 'latex', 'ltx'],
  mime: ['application/x-tex', 'text/x-tex'],
  detect: ['latex'],
  explain:
    'LaTeX is how most papers in mathematics and the sciences are written: plain text with commands in it, which a separate program sets as pages. Omsett reads the text, its headings, lists, tables, links and formulas, without running any of it, so commands a document defines for itself are not followed. A document of another kind can become one.',
  lossy: 'never',
  traits: [],
}
