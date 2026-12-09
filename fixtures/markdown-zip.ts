import { readZip } from '../packages/engines/src/archive/zip'

/**
 * Markdown whose pictures were put apart comes as a ZIP: the Markdown at the top, and nothing
 * else but pictures in "images/". That is checked, and the Markdown handed back to be checked
 * as any other Markdown is. Anything else, and a ZIP asked for as a ZIP, is handed back as it is.
 */
export async function markdownOf<T extends { name: string; format: string; blob: Blob }>(output: T, asked: string): Promise<T> {
  if (asked !== 'md' || output.format !== 'zip') return output
  const entries = (await readZip(new Uint8Array(await output.blob.arrayBuffer()))).filter((entry) => !entry.directory)
  const texts = entries.filter((entry) => !entry.name.startsWith('images/'))
  if (texts.length !== 1 || !/^[^/]+\.md$/.test(texts[0]!.name)) throw new Error(`a Markdown ZIP holds ${entries.map((e) => e.name).join(', ')}`)
  const strays = entries.filter((entry) => entry.name.startsWith('images/') && !/^images\/picture-\d+\.(?:png|jpg|gif|webp)$/.test(entry.name))
  if (strays.length > 0) throw new Error(`a Markdown ZIP holds ${strays.map((e) => e.name).join(', ')}`)
  return { ...output, name: texts[0]!.name, format: 'md', blob: new Blob([texts[0]!.data as BlobPart]) }
}
