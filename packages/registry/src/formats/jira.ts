import type { Format } from '../types'

export const jira: Format = {
  id: 'jira',
  name: 'Jira markup',
  category: 'text',
  extensions: ['jira'],
  mime: ['text/x-jira'],
  detect: ['jira'],
  explain:
    'Jira markup is the text Jira and Confluence accept in issues and comments. Text copied out of an issue becomes a document, with its headings, lists, tables and links.',
  lossy: 'never',
  traits: [],
  readOnly: 'Jira markup can be read but not written yet',
}
