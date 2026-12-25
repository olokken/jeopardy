import sharp from 'sharp'
import { z } from 'zod'
import { IMAGE_MAX_SIDE, isStaticImage } from '../../../convex/image'

export async function readQuestionImage(file: File) {
  const type = z.enum(['image/webp', 'image/avif']).parse(file.type)
  const bytes = await file.arrayBuffer()
  if (!isStaticImage(type, bytes)) throw new Error('Expected a static question image')
  const image = sharp(bytes, {
    limitInputPixels: IMAGE_MAX_SIDE * IMAGE_MAX_SIDE,
    failOn: 'warning',
  })
  const metadata = await image.metadata()
  if (
    metadata.width > IMAGE_MAX_SIDE ||
    metadata.height > IMAGE_MAX_SIDE ||
    (metadata.pages ?? 1) > 1
  )
    throw new Error('Invalid question image dimensions')
  await image.raw().toBuffer()
  return { type, bytes, size: { width: metadata.width, height: metadata.height } }
}
