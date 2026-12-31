import { NativeSelect } from '@/components/ui/native-select'
import { ADMIN_PAGE_SIZE } from '../../../../convex/rules'
import { GameTable } from './game-table'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { signOut, type Summary } from '../admin.functions'

const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Oslo' })
function Statistics({ games, loadedAt }: { games: Summary[]; loadedAt: number }) {
  const today = day.format(loadedAt)
  const counts = {
    'Total games': games.length,
    'Created today': games.filter((game) => day.format(game.createdAt) === today).length,
    'Empty games': games.filter((game) => !game.filled).length,
    'Games played': games.filter((game) => game.used > 0).length,
  }
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {Object.entries(counts).map(([label, count]) => (
        <div key={label} className="rounded-xl border p-4 shadow-sm">
          <dt className="text-sm text-muted-foreground">{label}</dt>
          <dd className="mt-1 text-3xl font-semibold tabular-nums">{count}</dd>
        </div>
      ))}
    </dl>
  )
}

function status(game: Summary) {
  if (!game.filled) return 'Empty'
  return game.filled === game.capacity ? 'Complete' : 'Partially filled'
}
export function Dashboard({
  initialGames,
  loadedAt,
}: {
  initialGames: Summary[]
  loadedAt: number
}) {
  const [games, setGames] = useState(initialGames)
  const [highlighted, setHighlighted] = useState<Summary | null>(null)
  useEffect(() => {
    if (!highlighted) return
    document.getElementById(`game-${highlighted.code}`)?.focus()
    const timer = setTimeout(() => setHighlighted(null), 3000)
    return () => clearTimeout(timer)
  }, [highlighted])
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState('All boards')
  const [order, setOrder] = useState('Newest first')
  const [page, setPage] = useState(1)
  const query = search.trim().toLowerCase()
  const matches = games.filter(
    (game) =>
      (filter === 'All boards' || status(game) === filter) &&
      [game.code, ...game.categories, ...game.teams].some((value) =>
        value.toLowerCase().includes(query),
      ),
  )
  if (order === 'Oldest first') matches.reverse()
  const pages = Math.max(1, Math.ceil(matches.length / ADMIN_PAGE_SIZE))
  const current = Math.min(page, pages)
  const visible = matches.slice((current - 1) * ADMIN_PAGE_SIZE, current * ADMIN_PAGE_SIZE)
  return (
    <main className="mx-auto grid max-w-6xl grid-cols-1 gap-6 px-4 py-8 md:p-10">
      <header className="flex items-center justify-between">
        <h1 className="text-3xl font-semibold tracking-tight">Games</h1>
        <form
          action={async () => {
            await signOut()
            window.location.reload()
          }}
        >
          <Button variant="outline">Log out</Button>
        </form>
      </header>
      <Statistics loadedAt={loadedAt} games={games} />
      <div className="flex flex-wrap gap-2" onChange={() => setPage(1)}>
        <Input
          className="min-w-52 flex-1"
          type="search"
          aria-label="Search games"
          placeholder="Search by code, category or team"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <NativeSelect
          aria-label="Board status"
          value={filter}
          onChange={(event) => setFilter(event.target.value)}
        >
          {['All boards', 'Empty', 'Partially filled', 'Complete'].map((value) => (
            <option key={value}>{value}</option>
          ))}
        </NativeSelect>
        <NativeSelect
          aria-label="Sort by creation date"
          value={order}
          onChange={(event) => setOrder(event.target.value)}
        >
          <option>Newest first</option>
          <option>Oldest first</option>
        </NativeSelect>
      </div>
      {visible.length === 0 ? (
        <p className="py-12 text-center text-muted-foreground">No games found</p>
      ) : (
        <GameTable
          key={JSON.stringify([search, filter, order, current, games[0]?.code])}
          games={visible}
          highlighted={highlighted}
          onDuplicated={(copy) => {
            setGames([copy, ...games])
            setSearch('')
            setFilter('All boards')
            setOrder('Newest first')
            setPage(1)
            setHighlighted(copy)
          }}
          onDeleted={(targets) => setGames(games.filter((game) => !targets.includes(game)))}
        />
      )}
      <footer className="flex items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground">
          Page {current} of {pages} · {matches.length} games
        </span>
        <div className="flex gap-2">
          <Button variant="outline" disabled={current === 1} onClick={() => setPage(current - 1)}>
            Previous
          </Button>
          <Button
            variant="outline"
            disabled={current === pages}
            onClick={() => setPage(current + 1)}
          >
            Next
          </Button>
        </div>
      </footer>
    </main>
  )
}
