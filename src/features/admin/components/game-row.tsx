import { QuestionImage } from '@/features/game/components/question-image'
import { getSpotifyTrackUrl } from '@/features/game/spotify'
import { TableRow, TableCell } from '@/components/ui/table'
import { Checkbox } from '@/components/ui/checkbox'
import { useState, useTransition } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getRows, type Game } from '@/features/game/game'
import { inspectGame, type Summary } from '../admin.functions'
import { DuplicateGame } from './duplicate-game'
const dateTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Oslo',
  dateStyle: 'medium',
  timeStyle: 'short',
})

export function GameRow({
  game,
  highlighted,
  onDuplicated,
  selected,
  onSelect,
  onDelete,
}: {
  game: Summary
  highlighted: boolean
  onDuplicated: (copy: Summary) => void
  selected: boolean
  onSelect: () => void
  onDelete: () => void
}) {
  const [expanded, setExpanded] = useState(false)
  const [details, setDetails] = useState<Game | null>(null)
  const [loading, startLoading] = useTransition()
  function toggle() {
    setExpanded(!expanded)
    if (expanded || details || loading) return
    startLoading(async () => {
      try {
        setDetails(await inspectGame({ data: game.code }))
      } catch {
        setDetails(null)
      }
    })
  }
  return (
    <>
      <TableRow
        data-highlighted={highlighted}
        className="border-t hover:bg-muted/40 data-[highlighted=true]:bg-primary/15 [&>td]:p-3"
      >
        <TableCell>
          <Checkbox
            checked={selected}
            onCheckedChange={onSelect}
            aria-label={'Select ' + game.code}
          />
        </TableCell>
        <TableCell>
          <Button
            variant="ghost"
            className="font-mono tracking-wide"
            aria-expanded={expanded}
            id={`game-${game.code}`}
            onClick={toggle}
          >
            <ChevronRight className={expanded ? 'rotate-90' : ''} />
            {game.code}
          </Button>
        </TableCell>
        <TableCell>{dateTime.format(game.createdAt)}</TableCell>
        <TableCell>
          {game.filled}/{game.capacity}
        </TableCell>
        <TableCell>{game.teams.length}</TableCell>
        <TableCell>
          {game.used}/{game.filled}
        </TableCell>
        <TableCell>
          <Button
            variant="ghost"
            size="icon"
            className="text-destructive"
            aria-label={'Delete ' + game.code}
            onClick={onDelete}
          >
            <Trash2 />
          </Button>
        </TableCell>
      </TableRow>
      {expanded && (
        <TableRow>
          <TableCell colSpan={7} className="bg-muted/40 p-5 whitespace-normal">
            {loading ? (
              'Loading game…'
            ) : details ? (
              <Details game={details} onDuplicated={onDuplicated} />
            ) : (
              <p role="alert">Game unavailable. Reload the page to try again.</p>
            )}
          </TableCell>
        </TableRow>
      )}
    </>
  )
}
function Details({ game, onDuplicated }: { game: Game; onDuplicated: (copy: Summary) => void }) {
  const params = { code: game.code }
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="outline">
          <Link to="/games/$code" params={params}>
            Edit
          </Link>
        </Button>
        <Button asChild>
          <Link to="/games/$code/play" params={params}>
            Play
          </Link>
        </Button>
        <DuplicateGame code={game.code} onDuplicated={onDuplicated} />
        {game.teams.map((team) => (
          <span className="rounded-full border bg-background px-3 py-1" key={team.id}>
            {team.name} · {team.score}
          </span>
        ))}
      </div>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {game.categories.map((category) => (
          <section key={category.id} className="rounded-lg border bg-background p-4 wrap-anywhere">
            <h3 className="font-semibold">{category.name}</h3>
            {category.questions.every((cell) => !cell) && (
              <p className="text-muted-foreground">No questions</p>
            )}
            {getRows(game).map((row) => {
              const cell = category.questions[row]
              return (
                cell && (
                  <div key={category.id + '-' + row} className="mt-3 border-t pt-3">
                    <p className="text-xs text-muted-foreground">
                      Row {row + 1}
                      {cell.isUsed ? ' · Played' : ''}
                    </p>
                    {cell.imageRevision && (
                      <QuestionImage
                        code={game.code}
                        cell={{ categoryId: category.id, row }}
                        revision={cell.imageRevision}
                        size={cell.imageSize}
                        enlarge
                      />
                    )}
                    {cell.song && (
                      <a
                        className="underline"
                        href={getSpotifyTrackUrl(cell.song.trackId)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Open song
                      </a>
                    )}
                    <p className="whitespace-pre-wrap">{cell.question}</p>
                    <p className="whitespace-pre-wrap text-muted-foreground">{cell.answer}</p>
                    {cell.answerImageRevision && (
                      <QuestionImage
                        alt="Answer image"
                        code={game.code}
                        cell={{ categoryId: category.id, row }}
                        revision={cell.answerImageRevision}
                        size={cell.answerImageSize}
                        enlarge
                      />
                    )}
                  </div>
                )
              )
            })}
          </section>
        ))}
      </div>
    </div>
  )
}
