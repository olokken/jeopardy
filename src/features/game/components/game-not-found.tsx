import { Link } from '@tanstack/react-router'

export function GameNotFound() {
  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col justify-center gap-3 p-6">
      <h1 className="text-2xl font-semibold">Game not found</h1>
      <p className="text-muted-foreground">
        No game has this code. Check it and try again from the{' '}
        <Link to="/" className="underline">
          home page
        </Link>
        .
      </p>
    </main>
  )
}
