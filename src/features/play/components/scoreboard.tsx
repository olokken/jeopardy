import { MinusIcon, PlusIcon } from 'lucide-react'
import { scoreSchema } from '../../../../convex/rules'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { EditableValue } from '@/features/game/components/editable-value'
import { findTeam, type Game } from '@/features/game/game'
import { changeScore, setScore } from '@/features/game/game.functions'
import type { Save } from '@/features/game/use-save'

function isScore(value: string) {
  return value !== '' && scoreSchema.safeParse(Number(value)).success
}

export function Scoreboard({
  save,
  game,
  openPoints,
}: {
  save: Save | undefined
  game: Game
  openPoints: number | null
}) {
  const { code, teams } = game

  function handleChange(teamId: string, amount: number) {
    if (!save || game.play?.type !== 'question') return
    const id = game.play.id
    save(() => changeScore({ data: { code, teamId, amount, id } }), {
      update(draft) {
        const team = findTeam(draft, teamId)
        if (team) team.score += amount
      },
    })
  }

  return (
    <section className="flex flex-col gap-2">
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">
        {teams.map(({ id, name, score }) => (
          <li key={id}>
            <Card size="sm">
              <CardContent className="flex flex-col items-center gap-1">
                <p className="w-full truncate text-center font-medium">{name}</p>
                {!save ? (
                  <p className="text-2xl font-semibold tabular-nums">{score}</p>
                ) : (
                  <div className="flex w-full items-center gap-1">
                    {openPoints !== null && (
                      <Button
                        variant="outline"
                        size="icon"
                        aria-label={`Take ${openPoints} from ${name}`}
                        onClick={() => handleChange(id, -openPoints)}
                      >
                        <MinusIcon />
                      </Button>
                    )}
                    <EditableValue
                      label={`Score for ${name}`}
                      value={String(score)}
                      isValid={isScore}
                      onSave={(value) =>
                        save(() => setScore({ data: { code, teamId: id, score: Number(value) } }), {
                          update(draft) {
                            const team = findTeam(draft, id)
                            if (team) team.score = Number(value)
                          },
                        })
                      }
                      className="border-transparent text-center text-2xl font-semibold tabular-nums md:text-2xl"
                    />
                    {openPoints !== null && (
                      <Button
                        variant="outline"
                        size="icon"
                        aria-label={`Give ${name} ${openPoints}`}
                        onClick={() => handleChange(id, openPoints)}
                      >
                        <PlusIcon />
                      </Button>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  )
}
