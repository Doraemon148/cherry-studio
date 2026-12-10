import { imageFilePreviewPlugin } from './plugins/image/imageFilePreviewPlugin'
import type { FilePreviewPlugin } from './types'

const plugins: readonly FilePreviewPlugin[] = [imageFilePreviewPlugin]

export const previewFormats = plugins.map(({ id, extensions, supportsSelectionReference }) => ({
  id,
  extensions,
  supportsSelectionReference: supportsSelectionReference === true
}))

export function resolvePreviewPlugin(name: string, mediaType?: string) {
  const normalizedMediaType = mediaType?.split(';', 1)[0].trim().toLowerCase()
  const mediaTypePlugin = plugins.find((plugin) => plugin.mediaTypes.includes(normalizedMediaType ?? ''))
  if (mediaTypePlugin) return mediaTypePlugin

  const extension = name
    .split(/[\\/]/)
    .at(-1)
    ?.match(/\.([^.]+)$/)?.[1]
    .toLowerCase()
  return plugins.find((plugin) => plugin.extensions.includes(extension ?? '')) ?? null
}

export function supportsPreview(name: string, mediaType?: string): boolean {
  return resolvePreviewPlugin(name, mediaType) !== null
}

export function canSelectPreview(name: string, mediaType?: string): boolean {
  return resolvePreviewPlugin(name, mediaType)?.supportsSelectionReference === true
}
