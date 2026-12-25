import { useState, useTransition } from 'react'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { deleteGames, type Summary } from '../admin.functions'
import { GameRow } from './game-row'

export function GameTable({
  games,
  onDeleted,
}: {
  games: Summary[]
  onDeleted: (codes: string[]) => void
}) {
  const [selected, setSelected] = useState<Summary[]>([])
  const [targets, setTargets] = useState<Summary[]>([])
  const [failed, setFailed] = useState(false)
  const [pending, startDelete] = useTransition()
  function confirm() {
    startDelete(async () => {
      setFailed(false)
      try {
        await deleteGames({ data: targets.map(({ code, createdAt }) => ({ code, createdAt })) })
        setTargets([])
        setSelected([])
        onDeleted(targets.map((game) => game.code))
      } catch {
        setFailed(true)
      }
    })
  }
  return (
    <div className="overflow-x-auto rounded-xl border">
      {selected.length > 0 && (
        <div className="border-b p-2">
          <Button variant="destructive" onClick={() => setTargets(selected)}>
            Delete selected ({selected.length})
          </Button>
        </div>
      )}
      <table className="w-full text-left text-sm whitespace-nowrap tabular-nums">
        <thead className="bg-muted text-muted-foreground">
          <tr>
            <th className="w-8 p-3">
              <input
                type="checkbox"
                aria-label="Select page"
                checked={selected.length === games.length}
                onChange={(event) => setSelected(event.target.checked ? games : [])}
              />
            </th>
            {['Game code', 'Created (Oslo)', 'Questions', 'Teams', 'Progress', 'Actions'].map(
              (title) => (
                <th key={title} className="p-3 font-medium">
                  {title}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {games.map((game) => (
            <GameRow
              key={game.code}
              game={game}
              selected={selected.includes(game)}
              onSelect={() =>
                setSelected(
                  selected.includes(game)
                    ? selected.filter((item) => item !== game)
                    : [...selected, game],
                )
              }
              onDelete={() => setTargets([game])}
            />
          ))}
        </tbody>
      </table>
      <AlertDialog
        open={targets.length > 0}
        onOpenChange={(open) => {
          if (!open && !pending) {
            setTargets([])
            setFailed(false)
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {targets.length === 1
                ? 'Delete game ' + targets[0]?.code + '?'
                : 'Delete ' + targets.length + ' games?'}
            </AlertDialogTitle>
            <AlertDialogDescription>
              This permanently deletes all questions, answers, teams and scores for the selected
              games. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {failed && (
            <p role="alert" className="text-destructive">
              Could not confirm deletion. Reload the page to check the games.
            </p>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <Button variant="destructive" disabled={pending} onClick={confirm}>
              {pending ? 'Deleting…' : 'Delete'}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
