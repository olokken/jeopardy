import { useNavigate } from '@tanstack/react-router'
import { useState, useTransition, type SubmitEvent } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { gameCodeSchema } from '@/features/game/game'

export function OpenGameForm() {
  const navigate = useNavigate()
  const [isOpening, startOpening] = useTransition()
  const [hasInvalidCode, setHasInvalidCode] = useState(false)

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const code = gameCodeSchema.safeParse(new FormData(event.currentTarget).get('code'))
    setHasInvalidCode(!code.success)
    if (!code.success) return

    startOpening(async () => {
      await navigate({ to: '/games/$code', params: { code: code.data } })
    })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      <Label htmlFor="code">Already have a code?</Label>
      <div className="flex gap-2">
        <Input
          id="code"
          name="code"
          required
          autoComplete="off"
          aria-invalid={hasInvalidCode}
          className="h-9 max-w-40 font-mono uppercase"
        />
        <Button type="submit" size="lg" variant="outline" disabled={isOpening}>
          Open game
        </Button>
      </div>
      {hasInvalidCode && (
        <p role="alert" className="text-sm text-destructive">
          A game code has 6 characters.
        </p>
      )}
    </form>
  )
}
