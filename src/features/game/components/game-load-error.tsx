import { useRouter } from '@tanstack/react-router'
import { useTransition } from 'react'
import { Button } from '@/components/ui/button'

export function GameLoadError() {
  const router = useRouter()
  const [isRetrying, startRetrying] = useTransition()

  function handleRetry() {
    startRetrying(async () => {
      await router.invalidate({ sync: true })
    })
  }

  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col items-start justify-center gap-4 p-6">
      <h1 className="text-2xl font-semibold">Could not load the game</h1>
      <p className="text-muted-foreground">Your scores and questions are still saved.</p>
      <Button disabled={isRetrying} onClick={handleRetry}>
        Try again
      </Button>
    </main>
  )
}
