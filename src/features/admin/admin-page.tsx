import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { loadAdmin, signIn } from './admin.functions'
import { Dashboard } from './components/dashboard'

export const Route = createFileRoute('/admin')({
  loader: async () => ({ games: await loadAdmin(), loadedAt: Date.now() }),
  headers: () => ({ 'Cache-Control': 'private, no-store' }),
  gcTime: 0,
  component: AdminPage,
})
function AdminPage() {
  const { games, loadedAt } = Route.useLoaderData()
  return games ? <Dashboard key={loadedAt} initialGames={games} loadedAt={loadedAt} /> : <Login />
}
function Login() {
  const [error, setError] = useState('')
  async function submit(form: FormData) {
    try {
      const data = form.get('password')
      if (typeof data !== 'string') return
      const result = await signIn({ data })
      if (result.success) window.location.reload()
      else
        setError(
          result.error === 'limited'
            ? 'Too many attempts. Try again in a minute.'
            : 'Incorrect password.',
        )
    } catch {
      setError('Could not sign in. Please try again.')
    }
  }
  return (
    <main className="mx-auto flex min-h-svh max-w-sm flex-col justify-center gap-6 p-6">
      <h1 className="text-3xl font-semibold tracking-tight">Admin sign in</h1>
      <form action={submit} className="grid gap-4">
        <Label htmlFor="password">Password</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          maxLength={4096}
        />
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <Button>Sign in</Button>
      </form>
    </main>
  )
}
