import { useLiveGame } from './use-live-game'
import { DisplayLink } from './components/display-link'
import { Reconnecting } from './components/reconnecting'
import { Link, createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { ConfirmButton } from './components/confirm-button'
import { EditBoard } from './components/edit-board'
import { GameLoadError } from './components/game-load-error'
import { GameNotFound } from './components/game-not-found'
import { QuestionDialog } from './components/question-dialog'
import { TeamEditor } from './components/team-editor'
import { countQuestions, type Cell } from './game'
import { resetGame, setAscendingOrder } from './game.functions'
import { loadGame } from './load-game'
import { useEditorSave } from './use-editor-save'

export const Route = createFileRoute('/games/$code')({
  loader: ({ params }) => loadGame(params.code),
  component: EditPage,
  notFoundComponent: GameNotFound,
  errorComponent: GameLoadError,
})

function EditPage() {
  const { game: loaded, disconnected } = useLiveGame(Route.useLoaderData())
  const [dialogs, setDialogs] = useState<{ cell: Cell; id: string }[]>([])
  const { game, save, isSaving, hasFailed, isEditingBlocked, retry, editorKey, hasRemoteChange } =
    useEditorSave(loaded, disconnected, () => setDialogs([]))
  const { code, categories, rowCount } = game
  const questionCount = countQuestions(game)
  const cellCount = categories.length * rowCount

  return (
    <main className="mx-auto flex min-h-svh max-w-7xl flex-col gap-8 p-6">
      {disconnected && <Reconnecting />}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <Link to="/" className="text-sm text-muted-foreground hover:underline">
            Home
          </Link>
          <p className="mt-4 text-sm text-muted-foreground">Game code</p>
          <h1 className="font-mono text-4xl font-semibold tracking-widest">{code}</h1>
          <p className="text-sm text-muted-foreground">
            Anyone with this code can see the answers and change the game.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="text-sm text-muted-foreground">
            {isSaving
              ? 'Saving…'
              : `${cellCount - questionCount} of ${cellCount} questions left to write`}
          </p>
          <DisplayLink code={code} />
          <ConfirmButton
            variant="outline"
            size="lg"
            disabled={isSaving || disconnected || isEditingBlocked}
            title="Reset this game?"
            description="All scores go back to zero and every question can be played again. Questions and team names stay."
            action="Reset game"
            onConfirm={() =>
              save((version) => resetGame({ data: { code, version } }), {
                update(draft) {
                  delete draft.play
                  for (const team of draft.teams) team.score = 0
                  for (const category of draft.categories) {
                    for (const question of category.questions) if (question) question.isUsed = false
                  }
                },
              })
            }
          >
            Reset game
          </ConfirmButton>
          {questionCount > 0 && !isSaving && !isEditingBlocked ? (
            <Button asChild size="lg">
              <Link to="/games/$code/play" params={{ code }}>
                Play
              </Link>
            </Button>
          ) : (
            <Button size="lg" disabled>
              Play
            </Button>
          )}
        </div>
      </header>
      {hasFailed && (
        <p role="alert" className="text-sm text-destructive">
          Could not save the change. Unsaved changes were discarded and the latest game was loaded.
        </p>
      )}
      {retry && (
        <div role="alert">
          Could not reload the game. Some changes may not have been saved. Editing is paused.{' '}
          <Button onClick={retry}>Retry</Button>
        </div>
      )}
      {!hasFailed && hasRemoteChange && (
        <p role="alert">
          The game changed on another device. Drafts were discarded and the latest board is shown.
        </p>
      )}
      <div key={editorKey} inert={isEditingBlocked || disconnected} className="flex flex-col gap-8">
        <div className="flex items-start gap-3">
          <Checkbox
            id="ascending-order"
            className="mt-1"
            aria-describedby="ascending-description"
            checked={game.requiresAscendingOrder ?? false}
            onCheckedChange={(checked) => {
              const requiresAscendingOrder = checked === true
              save(
                (version) => setAscendingOrder({ data: { code, requiresAscendingOrder, version } }),
                {
                  update(draft) {
                    draft.requiresAscendingOrder = requiresAscendingOrder
                  },
                },
              )
            }}
          />
          <div>
            <label htmlFor="ascending-order" className="text-sm font-medium">
              Require ascending question order
            </label>
            <p id="ascending-description" className="text-sm text-muted-foreground">
              Teams must choose the lowest available point value in each category.
            </p>
          </div>
        </div>
        <EditBoard
          game={game}
          save={save}
          onOpenCell={(cell) => {
            const dialog = { cell, id: crypto.randomUUID() }
            setDialogs((current) => [...current, dialog])
          }}
        />
        <TeamEditor game={game} save={save} isSaving={isSaving} />
      </div>
      {dialogs.map((dialog) => (
        <QuestionDialog
          disconnected={disconnected || isEditingBlocked}
          key={dialog.id}
          game={game}
          cell={dialog.cell}
          save={save}
          active={dialogs.at(-1) === dialog}
          onClose={() => setDialogs((current) => current.filter((other) => other !== dialog))}
        />
      ))}
    </main>
  )
}
