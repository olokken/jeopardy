import { PlusIcon, Trash2Icon } from 'lucide-react'
import { NAME_MAX_LENGTH, TEAM_LIMITS, nameSchema } from '../../../../convex/rules'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { findTeam, type Game } from '../game'
import { addTeam, deleteTeam, renameTeam } from '../game.functions'
import { pendingId, isPendingId } from '../use-save'
import type { EditorSave } from '../use-editor-save'
import { ConfirmButton } from './confirm-button'
import { EditableValue } from './editable-value'

export function TeamEditor({
  game,
  save,
  isSaving,
}: {
  game: Game
  save: EditorSave
  isSaving: boolean
}) {
  const { code, teams } = game

  return (
    <Card>
      <CardHeader>
        <CardTitle>Teams</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {teams.map(({ id, name, score }) => (
            <li key={id} className="flex gap-1">
              <EditableValue
                disabled={isPendingId(id)}
                label={`Name of team ${name}`}
                value={name}
                maxLength={NAME_MAX_LENGTH}
                isValid={(value) => nameSchema.safeParse(value).success}
                onSave={(value) =>
                  save(
                    (version) => renameTeam({ data: { code, teamId: id, name: value, version } }),
                    {
                      update(draft) {
                        const team = findTeam(draft, id)
                        if (team) team.name = value
                      },
                    },
                  )
                }
              />
              <ConfirmButton
                variant="ghost"
                size="icon"
                aria-label={`Delete team ${name}`}
                disabled={isSaving || teams.length <= TEAM_LIMITS.min}
                title={`Delete ${name}?`}
                description={`This also deletes their score of ${score}.`}
                action="Delete team"
                needsConfirmation={score !== 0}
                onConfirm={() =>
                  save((version) => deleteTeam({ data: { code, teamId: id, version } }), {
                    update(draft) {
                      draft.teams = draft.teams.filter((team) => team.id !== id)
                    },
                  })
                }
              >
                <Trash2Icon />
              </ConfirmButton>
            </li>
          ))}
        </ul>
        <Button
          variant="outline"
          disabled={teams.length >= TEAM_LIMITS.max}
          onClick={() => {
            save((version) => addTeam({ data: { code, version } }), {
              update({ teams }) {
                teams.push({
                  id: pendingId(teams.length),
                  name: `Team ${teams.length + 1}`,
                  score: 0,
                })
              },
            })
          }}
          className="self-start"
        >
          <PlusIcon /> Add team
        </Button>
      </CardContent>
    </Card>
  )
}
