import { IMAGE_MAX_SIDE, IMAGE_MAX_BYTES, isStaticImage } from '../../../convex/image'
import type { ImageSize } from './game'
import type { Result } from '@/lib/result'

export async function prepareImage(
  file: File,
  onDecoded?: (size: ImageSize) => void,
): Promise<Result<Blob, 'tooLarge' | 'unsupported' | 'encodingFailed'>> {
  if (file.size > IMAGE_MAX_BYTES) return { success: false, error: 'tooLarge' }
  if (!isStaticImage(file.type, await file.arrayBuffer()))
    return { success: false, error: 'unsupported' }
  if (typeof createImageBitmap !== 'function') return { success: false, error: 'encodingFailed' }
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch (error) {
    if (error instanceof DOMException) return { success: false, error: 'unsupported' }
    throw error
  }
  try {
    if (typeof OffscreenCanvas !== 'function') return { success: false, error: 'encodingFailed' }
    onDecoded?.({ width: bitmap.width, height: bitmap.height })
    const scale = Math.min(1, IMAGE_MAX_SIDE / Math.max(bitmap.width, bitmap.height))
    const canvas = new OffscreenCanvas(
      Math.max(1, Math.round(bitmap.width * scale)),
      Math.max(1, Math.round(bitmap.height * scale)),
    )
    const context = canvas.getContext('2d')
    if (!context || typeof canvas.convertToBlob !== 'function')
      return { success: false, error: 'encodingFailed' }
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    for (const type of ['image/avif', 'image/webp'] as const) {
      try {
        const blob = await canvas.convertToBlob({ type, quality: 0.85 })
        if (blob.type === type) return { success: true, data: blob }
      } catch (error) {
        if (!(error instanceof DOMException)) throw error
      }
    }
    return { success: false, error: 'encodingFailed' }
  } finally {
    bitmap.close()
  }
}
