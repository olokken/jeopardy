import { createFileRoute } from '@tanstack/react-router'
import { env } from '@/env/client'
import { CreateGameButton } from './components/create-game-button'
import { OpenGameForm } from './components/open-game-form'

export const Route = createFileRoute('/')({ component: HomePage })

function HomePage() {
  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col justify-center gap-8 p-6">
      <div className="flex flex-col gap-3">
        <h1 className="text-4xl font-semibold tracking-tight">{env.VITE_APP_NAME}</h1>
        <p className="text-muted-foreground">
          Create a game, get a code, and use the code to add questions and answers.
        </p>
      </div>
      <CreateGameButton />
      <OpenGameForm />
    </main>
  )
}
