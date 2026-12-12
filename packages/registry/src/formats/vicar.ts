import type { Format } from '../types'

export const vicar: Format = {
  id: 'vicar',
  name: 'VICAR',
  category: 'image',
  extensions: ['vicar', 'vic'],
  mime: ['image/x-vicar'],
  detect: ['vicar'],
  explain:
    "VICAR is the format NASA's Jet Propulsion Laboratory uses for pictures from spacecraft: a label of text, then the picture. Omsett reads the picture as shades of grey.",
  lossy: 'never',
  traits: [],
  readOnly: 'VICAR can be read but not written',
}
