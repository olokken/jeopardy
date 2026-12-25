import { createFileRoute } from '@tanstack/react-router'
import { env } from '@/env/client'

export const Route = createFileRoute('/')({ component: HomePage })

function HomePage() {
  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col justify-center gap-3 p-6">
      <h1 className="text-4xl font-semibold tracking-tight">{env.VITE_APP_NAME}</h1>
      <p className="text-muted-foreground">
        Create a game, get a code, and use the code to build a board with categories and questions.
      </p>
    </main>
  )
}
