export const IMAGE_MAX_SIDE = 1920
export const IMAGE_MAX_BYTES = 20 * 1024 * 1024

export function isStaticImage(type: string, bytes: ArrayBuffer) {
  const data = new DataView(bytes)

  if (type === 'image/jpeg')
    return bytes.byteLength >= 3 && data.getUint16(0) === 0xffd8 && data.getUint8(2) === 0xff
  if (type === 'image/avif') {
    if (tag(bytes, 4) !== 'ftyp' || tag(bytes, 8) !== 'avif') return false
    const end = Math.min(data.getUint32(0), bytes.byteLength)
    for (let offset = 16; offset + 4 <= end; offset += 4) {
      if (tag(bytes, offset) === 'avis') return false
    }
    return end >= 16
  }
  const webp = type === 'image/webp'
  if (webp) {
    if (tag(bytes, 0) !== 'RIFF' || tag(bytes, 8) !== 'WEBP') return false
  } else if (type !== 'image/png' || tag(bytes, 0) !== '\x89PNG' || tag(bytes, 4) !== '\r\n\x1a\n')
    return false

  return hasStaticPixels(bytes, webp)
}

function tag(bytes: ArrayBuffer, offset: number) {
  return String.fromCharCode(...new Uint8Array(bytes.slice(offset, offset + 4)))
}

function hasStaticPixels(bytes: ArrayBuffer, webp: boolean) {
  const data = new DataView(bytes)
  // Walk container chunks so compressed pixel data cannot be mistaken for animation flags.
  let offset = webp ? 12 : 8
  while (offset + 8 <= bytes.byteLength) {
    const chunk = tag(bytes, offset + (webp ? 0 : 4))
    const size = data.getUint32(offset + (webp ? 4 : 0), webp)
    if (chunk === 'acTL' || chunk === 'ANIM' || chunk === 'ANMF') return false
    if (webp ? chunk === 'VP8 ' || chunk === 'VP8L' : chunk === 'IDAT')
      return size > 0 && offset + 8 + size <= bytes.byteLength
    offset += webp ? 8 + size + (size % 2) : 12 + size
  }
  return false
}
