import { useNavigate } from '@tanstack/react-router'
import { useState, useTransition } from 'react'
import { Button } from '@/components/ui/button'
import { createGame } from '@/features/game/game.functions'

export function CreateGameButton() {
  const navigate = useNavigate()
  const [isCreating, startCreating] = useTransition()
  const [hasFailed, setHasFailed] = useState(false)

  function handleClick() {
    setHasFailed(false)
    startCreating(async () => {
      try {
        const code = await createGame()
        await navigate({ to: '/games/$code', params: { code } })
      } catch {
        setHasFailed(true)
      }
    })
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <Button size="lg" disabled={isCreating} onClick={handleClick}>
        {isCreating ? 'Creating…' : 'Create game'}
      </Button>
      {hasFailed && (
        <p role="alert" className="text-sm text-destructive">
          Could not create a game. Try again.
        </p>
      )}
    </div>
  )
}
