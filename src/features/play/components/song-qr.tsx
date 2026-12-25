import { useRouter } from '@tanstack/react-router'
import { QRCodeSVG } from 'qrcode.react'
import type { Question } from '@/features/game/game'
import { getSpotifyTrackUrl } from '@/features/song/spotify'

export function SongQr({ song }: { song: NonNullable<Question['song']> }) {
  const router = useRouter()
  const { hostname, origin } = window.location
  const isLocal =
    /(^|\.)localhost\.?$/.test(hostname) ||
    /^127(\.\d+){3}$/.test(hostname) ||
    ['0.0.0.0', '[::]', '[::1]'].includes(hostname)
  const destination = router.buildLocation({ to: '/song/$trackId/$start/$end', params: song })
  const url = isLocal ? getSpotifyTrackUrl(song.trackId) : new URL(destination.href, origin).href

  return (
    <figure className="flex flex-col items-center gap-2">
      <QRCodeSVG
        role="img"
        aria-label="Song QR code"
        value={url}
        size={224}
        marginSize={4}
        className="size-[clamp(9rem,30vh,16rem)] rounded-lg"
      />
      {isLocal && (
        <figcaption className="text-xl tabular-nums">
          Play from {song.start} to {song.end}
        </figcaption>
      )}
    </figure>
  )
}
