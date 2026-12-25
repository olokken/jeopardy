import sharp from 'sharp'
import { z } from 'zod'
import { isStaticImage } from '../../../convex/image'

export async function readQuestionImage(file: File) {
  const type = z.enum(['image/webp', 'image/avif']).parse(file.type)
  const bytes = await file.arrayBuffer()
  if (!isStaticImage(type, bytes)) throw new Error('Expected a static question image')
  const image = sharp(bytes, { limitInputPixels: 1920 * 1920, failOn: 'warning' })
  const metadata = await image.metadata()
  if (metadata.width > 1920 || metadata.height > 1920 || (metadata.pages ?? 1) > 1)
    throw new Error('Invalid question image dimensions')
  await image.raw().toBuffer()
  return { type, bytes }
}
