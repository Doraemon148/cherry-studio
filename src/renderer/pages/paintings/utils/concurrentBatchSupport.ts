import type { ImageGenerationMode, ImageGenerationSupport, ImageModeDef, SupportSpec } from '@shared/data/types/model'

export const MAX_CONCURRENT_BATCH_IMAGES = 10

const DEFAULT_NUM_IMAGES_SPEC: SupportSpec = {
  type: 'range',
  min: 1,
  max: MAX_CONCURRENT_BATCH_IMAGES,
  step: 1,
  default: 1
}

function widenModeSupports(mode: ImageGenerationMode, def: ImageModeDef): ImageModeDef {
  if (mode === 'upscale') return def
  const existing = def.supports?.numImages
  const nextNumImages: SupportSpec =
    existing?.type === 'range'
      ? {
          ...existing,
          min: 1,
          max: Math.max(existing.max, MAX_CONCURRENT_BATCH_IMAGES),
          step: existing.step ?? 1
        }
      : DEFAULT_NUM_IMAGES_SPEC

  return {
    ...def,
    supports: {
      ...def.supports,
      numImages: nextNumImages
    }
  }
}

/**
 * Ensures every image-generation model exposes a 1..10 `numImages` batch control
 * in non-upscale modes. Client-side fan-out in `AiService.runImageRequest`
 * executes `numImages > 1` as concurrent `n = 1` requests regardless of upstream
 * `n` limits.
 */
export function withConcurrentBatchSupport(support: ImageGenerationSupport | undefined): ImageGenerationSupport {
  const rawModes = support?.modes
  if (!rawModes || Object.keys(rawModes).length === 0) {
    return {
      modes: {
        generate: {
          supports: {
            numImages: DEFAULT_NUM_IMAGES_SPEC
          }
        }
      }
    }
  }

  const nextModes: Partial<Record<ImageGenerationMode, ImageModeDef>> = {}
  for (const [modeKey, modeDef] of Object.entries(rawModes) as [ImageGenerationMode, ImageModeDef | undefined][]) {
    if (!modeDef) continue
    nextModes[modeKey] = widenModeSupports(modeKey, modeDef)
  }

  return {
    ...support,
    modes: nextModes
  }
}
