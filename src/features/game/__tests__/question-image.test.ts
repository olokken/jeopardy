// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest'
import { prepareImage } from '../question-image'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

it('fits a portrait into 1920 pixels and falls back when AVIF returns PNG', async () => {
  const source = new File([new Uint8Array([255, 216, 255])], 'photo.jpg', { type: 'image/jpeg' })
  vi.stubGlobal('createImageBitmap', async () => ({ width: 2000, height: 4000, close: vi.fn() }))
  const encode = vi.fn(
    async ({ type }: ImageEncodeOptions) =>
      new Blob(['data'], { type: type === 'image/avif' ? 'image/png' : 'image/webp' }),
  )
  vi.stubGlobal(
    'OffscreenCanvas',
    class {
      constructor(width: number, height: number) {
        expect([width, height]).toEqual([960, 1920])
      }
      getContext() {
        return { drawImage: vi.fn() }
      }
      convertToBlob = encode
    },
  )
  const result = await prepareImage(source)
  if (!result.success) throw new Error(result.error)
  expect(result.data.type).toBe('image/webp')
  expect(encode.mock.calls.map((call) => call[0].type)).toEqual(['image/avif', 'image/webp'])
})

it.each([
  ['image/gif', 'GIF89a'],
  ['image/webp', 'RIFF0000WEBPANIM\0\0\0\0VP8L\x01\0\0\0x'],
  ['image/png', '\x89PNG\r\n\x1a\n\0\0\0\0acTL0000\0\0\0\x01IDATx'],
  ['image/avif', '0000ftypavis'],
  ['image/jpeg', 'GIF89a'],
])('rejects animated or mislabeled %s before decoding', async (type, header) => {
  const file = new File([Uint8Array.from(header, (c) => c.charCodeAt(0))], 'image', { type })
  expect(await prepareImage(file)).toEqual({ success: false, error: 'unsupported' })
})

it('rejects originals above 20 MB', async () => {
  const file = new File([new Uint8Array(20 * 1024 * 1024 + 1)], 'large.jpg', { type: 'image/jpeg' })
  expect(await prepareImage(file)).toEqual({ success: false, error: 'tooLarge' })
})

it('reports a corrupt JPEG as a recoverable failure', async () => {
  vi.stubGlobal('createImageBitmap', async () => {
    throw new DOMException('Invalid image', 'InvalidStateError')
  })
  const file = new File([new Uint8Array([255, 216, 255])], 'broken.jpg', { type: 'image/jpeg' })
  expect(await prepareImage(file)).toEqual({ success: false, error: 'unsupported' })
})

it('reports unavailable browser encoding as a recoverable failure', async () => {
  vi.stubGlobal('createImageBitmap', async () => ({ width: 1, height: 1, close: vi.fn() }))
  vi.stubGlobal('OffscreenCanvas', undefined)
  const file = new File([new Uint8Array([255, 216, 255])], 'photo.jpg', { type: 'image/jpeg' })
  expect(await prepareImage(file)).toEqual({ success: false, error: 'encodingFailed' })
})
