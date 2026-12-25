import { Link } from '@tanstack/react-router'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import type { Game } from '@/features/game/game'
import { rankTeams } from '../rank-teams'

export function Ranking({ game, onClose }: { game: Game; onClose: () => void }) {
  return (
    <section className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6">
      <h1 className="text-center text-4xl font-semibold">Final scores</h1>
      <ol className="flex flex-col gap-2">
        {rankTeams(game.teams).map(({ id, name, score, place }) => (
          <li key={id}>
            <Card>
              <CardContent className="flex items-center gap-6 text-2xl">
                <span className="text-muted-foreground tabular-nums">{place}</span>
                <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
                <span className="font-semibold tabular-nums">{score}</span>
              </CardContent>
            </Card>
          </li>
        ))}
      </ol>
      <div className="flex justify-center gap-2">
        <Button size="lg" onClick={onClose}>
          Back to board
        </Button>
        <Button asChild size="lg" variant="outline">
          <Link to="/games/$code" params={{ code: game.code }}>
            Edit game
          </Link>
        </Button>
      </div>
    </section>
  )
}
