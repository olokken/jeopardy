import { createFileRoute } from '@tanstack/react-router'
import { songSchema } from '../../../convex/rules'
import { Button } from '@/components/ui/button'
import { getSpotifyTrackUrl } from './spotify'

export const Route = createFileRoute('/song/$trackId/$start/$end')({
  component: SongPage,
})

function SongPage() {
  const song = songSchema.safeParse(Route.useParams())
  if (!song.success) return <main className="p-8">Invalid song link. Scan the code again.</main>

  const { trackId, start, end } = song.data
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 p-6 text-center">
      <h1 className="text-2xl font-semibold">Song playback</h1>
      <dl className="grid grid-cols-2 divide-x rounded-xl border bg-card py-5">
        <div>
          <dt className="text-sm text-muted-foreground">Start at</dt>
          <dd className="text-3xl font-semibold tabular-nums">{start}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Pause at</dt>
          <dd className="text-3xl font-semibold tabular-nums">{end}</dd>
        </div>
      </dl>
      <p className="text-muted-foreground">
        Seek to the start time in Spotify and pause manually at the end.
      </p>
      <Button asChild size="lg">
        <a href={getSpotifyTrackUrl(trackId)} referrerPolicy="no-referrer">
          Open in Spotify
        </a>
      </Button>
    </main>
  )
}
