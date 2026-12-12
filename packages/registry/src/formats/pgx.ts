import type { Format } from '../types'

export const pgx: Format = {
  id: 'pgx',
  name: 'PGX',
  category: 'image',
  extensions: ['pgx'],
  mime: ['image/x-pgx'],
  detect: ['pgx'],
  explain:
    "PGX is the format the JPEG 2000 standard's own test pictures come in: one channel of a picture, as plain numbers.",
  lossy: 'never',
  traits: [],
  readOnly: 'PGX can be read but not written',
}
