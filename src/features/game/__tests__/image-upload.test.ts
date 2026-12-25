import sharp from 'sharp'
import { expect, it } from 'vitest'
import { readQuestionImage } from '../image-upload.server'

it('rejects an AVIF header with no pixels before replacing an image', async () => {
  const file = new File(['\0\0\0\x10ftypavif\0\0\0\0'], 'empty.avif', { type: 'image/avif' })
  await expect(readQuestionImage(file)).rejects.toThrow()
})

it.each(['webp', 'avif'] as const)(
  'accepts a decoded static %s without re-encoding',
  async (format) => {
    const pixels = await sharp({
      create: { width: 10, height: 12, channels: 3, background: 'white' },
    })
      .toFormat(format)
      .toBuffer()
    const file = new File([new Uint8Array(pixels)], 'question', { type: 'image/' + format })
    expect(await readQuestionImage(file)).toEqual({
      type: file.type,
      size: { width: 10, height: 12 },
      bytes: await file.arrayBuffer(),
    })
  },
)

it('rejects images exceeding the longest side limit', async () => {
  const pixels = await sharp({
    create: { width: 1921, height: 1, channels: 3, background: 'black' },
  })
    .webp()
    .toBuffer()
  await expect(
    readQuestionImage(new File([new Uint8Array(pixels)], 'question', { type: 'image/webp' })),
  ).rejects.toThrow('dimensions')
})
