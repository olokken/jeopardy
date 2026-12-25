import type { ComponentProps } from 'react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'

interface ConfirmButtonProps extends Omit<ComponentProps<typeof Button>, 'onClick'> {
  title: string
  description: string
  action: string
  needsConfirmation?: boolean
  onConfirm: () => void
}

export function ConfirmButton({
  title,
  description,
  action,
  needsConfirmation = true,
  onConfirm,
  ...buttonProps
}: ConfirmButtonProps) {
  if (!needsConfirmation) return <Button {...buttonProps} onClick={onConfirm} />

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button {...buttonProps} />
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            {action}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
