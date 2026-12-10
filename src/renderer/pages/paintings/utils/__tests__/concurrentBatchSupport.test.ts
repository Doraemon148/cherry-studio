import { describe, expect, it } from 'vitest'

import { MAX_CONCURRENT_BATCH_IMAGES, withConcurrentBatchSupport } from '../concurrentBatchSupport'

describe('withConcurrentBatchSupport', () => {
  it('injects a 1..10 numImages range when registry support is undefined', () => {
    const result = withConcurrentBatchSupport(undefined)
    expect(result).toEqual({
      modes: {
        generate: {
          supports: {
            numImages: {
              type: 'range',
              min: 1,
              max: MAX_CONCURRENT_BATCH_IMAGES,
              step: 1,
              default: 1
            }
          }
        }
      }
    })
  })

  it('widens existing numImages max < 10 up to 10 while preserving other supports', () => {
    const result = withConcurrentBatchSupport({
      modes: {
        generate: {
          supports: {
            size: { type: 'enum', options: ['1024x1024'], default: '1024x1024' },
            numImages: { type: 'range', min: 1, max: 4, default: 2 }
          }
        },
        edit: {
          supports: {
            size: { type: 'enum', options: ['1024x1024'] }
          }
        }
      }
    })

    expect(result.modes.generate?.supports.numImages).toEqual({
      type: 'range',
      min: 1,
      max: 10,
      step: 1,
      default: 2
    })
    expect(result.modes.generate?.supports.size).toEqual({
      type: 'enum',
      options: ['1024x1024'],
      default: '1024x1024'
    })
    expect(result.modes.edit?.supports.numImages).toEqual({
      type: 'range',
      min: 1,
      max: 10,
      step: 1,
      default: 1
    })
  })

  it('does not inject numImages into upscale mode', () => {
    const result = withConcurrentBatchSupport({
      modes: {
        generate: {
          supports: {
            imageResolution: { type: 'enum', options: ['1K', '2K'] }
          }
        },
        upscale: {
          requirePrompt: false,
          supports: {
            imageResolution: { type: 'enum', options: ['2K', '4K'] }
          }
        }
      }
    })

    expect(result.modes.generate?.supports.numImages).toBeDefined()
    expect(result.modes.upscale?.supports.numImages).toBeUndefined()
  })
})
