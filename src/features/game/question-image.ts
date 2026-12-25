import { isStaticImage } from '../../../convex/image'
import type { Result } from '@/lib/result'

export async function prepareImage(file: File): Promise<Result<Blob, 'tooLarge' | 'unsupported'>> {
  if (file.size > 20 * 1024 * 1024) return { success: false, error: 'tooLarge' }
  if (!isStaticImage(file.type, await file.arrayBuffer()))
    return { success: false, error: 'unsupported' }
  const bitmap = await createImageBitmap(file)
  try {
    const scale = Math.min(1, 1920 / Math.max(bitmap.width, bitmap.height))
    const canvas = new OffscreenCanvas(
      Math.max(1, Math.round(bitmap.width * scale)),
      Math.max(1, Math.round(bitmap.height * scale)),
    )
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Cannot process image')
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    for (const type of ['image/avif', 'image/webp'] as const) {
      try {
        const blob = await canvas.convertToBlob({ type, quality: 0.85 })
        if (blob.type === type) return { success: true, data: blob }
      } catch (error) {
        if (type === 'image/webp') throw error
      }
    }
    throw new Error('Image encoding unavailable')
  } finally {
    bitmap.close()
  }
}
