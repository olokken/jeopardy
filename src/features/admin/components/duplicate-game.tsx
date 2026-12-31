import { useState, useTransition } from 'react'
import {
  AlertDialog,
  AlertDialogTrigger,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { duplicateGame, type Summary } from '../admin.functions'

export function DuplicateGame({
  code,
  onDuplicated,
}: {
  code: string
  onDuplicated: (copy: Summary) => void
}) {
  const [open, setOpen] = useState(false)
  const [failed, setFailed] = useState(false)
  const [pending, startDuplicate] = useTransition()
  function confirm() {
    setFailed(false)
    startDuplicate(async () => {
      let copy: Summary
      try {
        copy = await duplicateGame({ data: code })
      } catch {
        setFailed(true)
        return
      }
      setOpen(false)
      onDuplicated(copy)
    })
  }
  return (
    <AlertDialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return
        setFailed(false)
        setOpen(next)
      }}
    >
      <AlertDialogTrigger asChild>
        <Button variant="outline">Duplicate</Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Duplicate game {code}?</AlertDialogTitle>
          <AlertDialogDescription>
            The new game will have its own code and an independent copy of the board. It will start
            with fresh default teams, zero scores and all questions unplayed.
          </AlertDialogDescription>
        </AlertDialogHeader>
        {failed && (
          <p role="alert" className="text-destructive">
            Could not duplicate this game. Please try again or cancel.
          </p>
        )}
        <AlertDialogFooter>
          <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
          <Button disabled={pending} onClick={confirm}>
            {pending ? 'Duplicating…' : 'Duplicate game'}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
