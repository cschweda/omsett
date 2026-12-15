import type { Format } from '../types'

export const dpx: Format = {
  id: 'dpx',
  name: 'DPX',
  category: 'image',
  extensions: ['dpx'],
  mime: ['image/x-dpx'],
  detect: ['dpx'],
  explain:
    "DPX is the film industry's format for a single frame of a scanned or rendered film, one file to a frame. Editing and colour-grading software reads it; ordinary software does not.",
  lossy: 'never',
  traits: ['full-color'],
}
