import type { Format } from '../types'

export const cin: Format = {
  id: 'cin',
  name: 'Cineon',
  category: 'image',
  extensions: ['cin'],
  mime: ['image/cineon'],
  detect: ['cin'],
  explain:
    "Cineon is Kodak's format for a frame of scanned film, the forerunner of DPX. It is found in film archives and visual-effects work.",
  lossy: 'never',
  traits: ['full-color'],
  readOnly: 'Cineon can be read but not written',
}
