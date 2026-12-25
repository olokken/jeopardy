import { useState, useTransition } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { getRows, type Game } from '@/features/game/game'
import { inspectGame, type Summary } from '../admin.functions'
const dateTime = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/Oslo',
  dateStyle: 'medium',
  timeStyle: 'short',
})

export function GameRow({
  game,
  selected,
  onSelect,
  onDelete,
}: {
  game: Summary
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
      <tr className="border-t hover:bg-muted/40 [&>td]:p-3">
        <td>
          <input
            type="checkbox"
            checked={selected}
            onChange={onSelect}
            aria-label={'Select ' + game.code}
          />
        </td>
        <td>
          <Button
            variant="ghost"
            className="font-mono tracking-wide"
            aria-expanded={expanded}
            onClick={toggle}
          >
            <ChevronRight className={expanded ? 'rotate-90' : ''} />
            {game.code}
          </Button>
        </td>
        <td>{dateTime.format(game.createdAt)}</td>
        <td>
          {game.filled}/{game.capacity}
        </td>
        <td>{game.teams.length}</td>
        <td>
          {game.used}/{game.filled}
        </td>
        <td>
          <Button
            variant="ghost"
            size="icon"
            className="text-destructive"
            aria-label={'Delete ' + game.code}
            onClick={onDelete}
          >
            <Trash2 />
          </Button>
        </td>
      </tr>
      {expanded && (
        <tr>
          <td colSpan={7} className="bg-muted/40 p-5 whitespace-normal">
            {loading ? (
              'Loading game…'
            ) : details ? (
              <Details game={details} />
            ) : (
              <p role="alert">Game unavailable. Reload the page to try again.</p>
            )}
          </td>
        </tr>
      )}
    </>
  )
}
function Details({ game }: { game: Game }) {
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
                    <p className="whitespace-pre-wrap">{cell.question}</p>
                    <p className="whitespace-pre-wrap text-muted-foreground">{cell.answer}</p>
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
