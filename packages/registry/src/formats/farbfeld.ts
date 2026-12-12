import type { Format } from '../types'

export const farbfeld: Format = {
  id: 'farbfeld',
  name: 'Farbfeld',
  category: 'image',
  extensions: ['ff'],
  mime: ['image/x-farbfeld'],
  detect: ['farbfeld'],
  explain:
    'Farbfeld is about the simplest picture format there is that keeps everything: a size, then every pixel in full, with transparency, at sixteen bits a channel. It is used by programmers and command-line tools.',
  lossy: 'never',
  traits: ['alpha', 'full-color'],
}
