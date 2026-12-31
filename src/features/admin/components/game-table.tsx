import { Table, TableHeader, TableBody, TableRow, TableHead } from '@/components/ui/table'
import { Checkbox } from '@/components/ui/checkbox'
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
  highlighted,
  onDuplicated,
  onDeleted,
}: {
  games: Summary[]
  highlighted: Summary | null
  onDuplicated: (copy: Summary) => void
  onDeleted: (targets: Summary[]) => void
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
        onDeleted(targets)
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
      <Table className="w-full text-left text-sm whitespace-nowrap tabular-nums">
        <TableHeader className="bg-muted text-muted-foreground">
          <TableRow>
            <TableHead className="w-8 p-3">
              <Checkbox
                aria-label="Select page"
                checked={selected.length === games.length}
                onCheckedChange={(checked) => setSelected(checked === true ? games : [])}
              />
            </TableHead>
            {['Game code', 'Created (Oslo)', 'Questions', 'Teams', 'Progress', 'Actions'].map(
              (title) => (
                <TableHead key={title} className="p-3 font-medium">
                  {title}
                </TableHead>
              ),
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {games.map((game) => (
            <GameRow
              key={game.code}
              game={game}
              highlighted={highlighted === game}
              onDuplicated={onDuplicated}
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
        </TableBody>
      </Table>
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
