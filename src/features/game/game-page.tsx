import { Link, createFileRoute, notFound } from '@tanstack/react-router'
import { AddQuestionForm } from './components/add-question-form'
import { QuestionList } from './components/question-list'
import { getGame } from './game.functions'

export const Route = createFileRoute('/games/$code')({
  loader: async ({ params }) => {
    const game = await getGame({ data: { code: params.code } })
    if (!game) throw notFound()
    return game
  },
  component: GamePage,
  notFoundComponent: GameNotFound,
})

function GamePage() {
  const { code, questions } = Route.useLoaderData()

  return (
    <main className="mx-auto flex min-h-svh max-w-2xl flex-col gap-8 p-6">
      <header className="flex flex-col gap-1">
        <Link to="/" className="text-sm text-muted-foreground hover:underline">
          Home
        </Link>
        <p className="mt-4 text-sm text-muted-foreground">Game code</p>
        <h1 className="font-mono text-4xl font-semibold tracking-widest">{code}</h1>
      </header>
      <AddQuestionForm code={code} />
      <QuestionList questions={questions} />
    </main>
  )
}

function GameNotFound() {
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
