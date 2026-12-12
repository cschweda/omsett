import type { Format } from '../types'

export const ipynb: Format = {
  id: 'ipynb',
  name: 'Jupyter notebook',
  category: 'text',
  extensions: ['ipynb'],
  mime: ['application/x-ipynb+json'],
  detect: ['ipynb'],
  explain:
    'A Jupyter notebook is text, code and the results of running it, kept together in one file. Converting it to a web page, a Word document, Markdown or a PDF sets out its text, its code and the results as they were saved. Nothing in the notebook is run.',
  lossy: 'never',
  traits: [],
}
