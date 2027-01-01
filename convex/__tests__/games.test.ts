// @vitest-environment edge-runtime
import { convexTest } from 'convex-test'
import { expect, it } from 'vitest'
import { api } from '../_generated/api'
import schema from '../schema'

const modules = import.meta.glob(['../**/*.{ts,js}', '!../**/*.test.ts'])
const serverKey = 'test-server-key'
const norway = { question: 'Capital of Norway?', answer: 'Oslo' }

async function startGame() {
  const t = convexTest(schema, modules)
  const code = await t.mutation(api.games.create, { serverKey })
  const game = { serverKey, code }

  async function getGame() {
    const found = await t.query(api.games.get, game)
    if (!found) throw new Error('The game is missing')
    return found
  }

  async function getCategoryId(index: number) {
    const id = (await getGame()).categories[index]?.id
    if (!id) throw new Error(`Category ${index} is missing`)
    return id
  }

  async function getTeamId(index: number) {
    const id = (await getGame()).teams[index]?.id
    if (!id) throw new Error(`Team ${index} is missing`)
    return id
  }

  return { t, game, getGame, getCategoryId, getTeamId }
}

it('creates an empty five by five board with two teams', async () => {
  const { game, getGame } = await startGame()

  expect(game.code).toMatch(/^[2-9A-HJKMNP-Z]{6}$/)
  const { code, rowCount, categories, teams } = await getGame()
  expect(code).toBe(game.code)
  expect(rowCount).toBe(5)
  expect(categories.map(({ name }) => name)).toEqual([
    'Category 1',
    'Category 2',
    'Category 3',
    'Category 4',
    'Category 5',
  ])
  expect(categories.map(({ questions }) => questions)).toEqual(
    Array(5).fill([null, null, null, null, null]),
  )
  expect(teams).toMatchObject([
    { name: 'Team 1', score: 0 },
    { name: 'Team 2', score: 0 },
  ])
})

it('refuses requests without the right server key', async () => {
  const { t, game } = await startGame()
  const wrongKey = { ...game, serverKey: 'wrong' }

  await expect(t.mutation(api.games.create, { serverKey: 'wrong' })).rejects.toThrow('server key')
  await expect(t.query(api.games.get, wrongKey)).rejects.toThrow('server key')
  await expect(t.mutation(api.board.addRow, wrongKey)).rejects.toThrow('server key')
})

it('finds and changes nothing when the code is unknown', async () => {
  const { t } = await startGame()
  const unknown = { serverKey, code: 'NOGAME' }

  await expect(t.query(api.games.get, unknown)).resolves.toBeNull()
  await expect(t.mutation(api.board.addRow, unknown)).rejects.toThrow('No game')
})

it('saves, changes, and clears a question in its own game only', async () => {
  const { t, game, getGame, getCategoryId } = await startGame()
  const otherCode = await t.mutation(api.games.create, { serverKey })
  const cell = { ...game, categoryId: await getCategoryId(1), row: 2 }

  await t.mutation(api.board.saveQuestion, { ...cell, question: ' Capital? ', answer: ' Bergen ' })
  expect((await getGame()).categories[1]?.questions[2]).toEqual({
    question: 'Capital?',
    answer: 'Bergen',
    isUsed: false,
  })

  await t.mutation(api.board.saveQuestion, { ...cell, ...norway })
  expect((await getGame()).categories[1]?.questions[2]).toMatchObject(norway)
  const otherGame = await t.query(api.games.get, { serverKey, code: otherCode })
  expect(otherGame?.categories[1]?.questions[2]).toBeNull()

  await t.mutation(api.board.clearQuestion, cell)
  expect((await getGame()).categories[1]?.questions[2]).toBeNull()
})

it('refuses blank or overlong text and cells outside the board', async () => {
  const { t, game, getCategoryId, getTeamId } = await startGame()
  const categoryId = await getCategoryId(0)
  const teamId = await getTeamId(0)
  const cell = { ...game, categoryId, row: 0, ...norway }

  await expect(t.mutation(api.board.saveQuestion, { ...cell, answer: ' ' })).rejects.toThrow()
  await expect(
    t.mutation(api.board.saveQuestion, { ...cell, question: 'a'.repeat(501) }),
  ).rejects.toThrow()
  await expect(t.mutation(api.board.saveQuestion, { ...cell, row: 5 })).rejects.toThrow()
  await expect(t.mutation(api.board.saveQuestion, { ...cell, row: 0.5 })).rejects.toThrow()
  await expect(
    t.mutation(api.board.saveQuestion, { ...cell, categoryId: 'unknown' }),
  ).rejects.toThrow()
  await expect(
    t.mutation(api.board.renameCategory, { ...game, categoryId, name: '' }),
  ).rejects.toThrow()
  await expect(
    t.mutation(api.teams.renameTeam, { ...game, teamId, name: 'a'.repeat(41) }),
  ).rejects.toThrow()
})

it('moves the questions below a deleted row up', async () => {
  const { t, game, getGame, getCategoryId } = await startGame()
  const categoryId = await getCategoryId(0)
  await t.mutation(api.board.saveQuestion, { ...game, categoryId, row: 3, ...norway })

  await t.mutation(api.board.deleteRow, { ...game, row: 1 })

  const { rowCount, categories } = await getGame()
  expect(rowCount).toBe(4)
  expect(categories[0]?.questions[2]).toMatchObject(norway)
  expect(categories[0]?.questions).toHaveLength(4)
  expect(categories[4]?.questions).toHaveLength(4)
})

it('keeps between one and ten rows', async () => {
  const { t, game, getGame } = await startGame()

  for (let row = 5; row < 10; row++) await t.mutation(api.board.addRow, game)
  await expect(t.mutation(api.board.addRow, game)).rejects.toThrow()
  expect((await getGame()).categories[0]?.questions).toHaveLength(10)

  for (let row = 9; row > 0; row--) await t.mutation(api.board.deleteRow, { ...game, row })
  await expect(t.mutation(api.board.deleteRow, { ...game, row: 0 })).rejects.toThrow()
  expect((await getGame()).rowCount).toBe(1)
})

it('adds, renames, and deletes categories, keeping between one and six', async () => {
  const { t, game, getGame, getCategoryId } = await startGame()
  await t.mutation(api.board.addRow, game)
  await t.mutation(api.board.addCategory, game)
  await expect(t.mutation(api.board.addCategory, game)).rejects.toThrow()
  const added = (await getGame()).categories[5]
  expect(added).toMatchObject({ name: 'Category 6', questions: Array(6).fill(null) })

  const categoryId = await getCategoryId(5)
  await t.mutation(api.board.renameCategory, { ...game, categoryId, name: ' Geography ' })
  for (let count = 6; count > 1; count--) {
    await t.mutation(api.board.deleteCategory, { ...game, categoryId: await getCategoryId(0) })
  }
  await expect(t.mutation(api.board.deleteCategory, { ...game, categoryId })).rejects.toThrow()
  expect((await getGame()).categories).toMatchObject([{ id: categoryId, name: 'Geography' }])
})

it('adds, renames, and deletes teams, keeping between two and six', async () => {
  const { t, game, getGame, getTeamId } = await startGame()
  for (let count = 2; count < 6; count++) await t.mutation(api.teams.addTeam, game)
  await expect(t.mutation(api.teams.addTeam, game)).rejects.toThrow()

  const teamId = await getTeamId(5)
  await t.mutation(api.teams.renameTeam, { ...game, teamId, name: ' Oslo ' })
  for (let count = 6; count > 2; count--) {
    await t.mutation(api.teams.deleteTeam, { ...game, teamId: await getTeamId(0) })
  }
  await expect(t.mutation(api.teams.deleteTeam, { ...game, teamId })).rejects.toThrow()
  expect((await getGame()).teams).toMatchObject([{ name: 'Team 5' }, { name: 'Oslo' }])
})

it('changes the score of one team by an amount or to a typed value', async () => {
  const { t, game, getGame, getTeamId } = await startGame()
  const first = { ...game, teamId: await getTeamId(0) }
  const second = { ...game, teamId: await getTeamId(1) }

  await t.mutation(api.teams.changeScore, { ...first, amount: 300 })
  await t.mutation(api.teams.changeScore, { ...first, amount: -500 })
  await t.mutation(api.teams.setScore, { ...second, score: 1250 })

  expect((await getGame()).teams).toMatchObject([{ score: -200 }, { score: 1250 }])
  await expect(t.mutation(api.teams.setScore, { ...second, score: 1.5 })).rejects.toThrow()
  await expect(t.mutation(api.teams.setScore, { ...second, score: NaN })).rejects.toThrow()
})

it('marks questions as used and back, and keeps that when the text is edited', async () => {
  const { t, game, getGame, getCategoryId } = await startGame()
  const cell = { ...game, categoryId: await getCategoryId(0), row: 0 }
  await expect(t.mutation(api.board.setQuestionUsed, { ...cell, isUsed: true })).rejects.toThrow()
  await t.mutation(api.board.saveQuestion, { ...cell, ...norway })

  await t.mutation(api.board.setQuestionUsed, { ...cell, isUsed: true })
  await t.mutation(api.board.saveQuestion, { ...cell, ...norway, answer: 'Oslo!' })
  expect((await getGame()).categories[0]?.questions[0]).toMatchObject({
    answer: 'Oslo!',
    isUsed: true,
  })

  await t.mutation(api.board.setQuestionUsed, { ...cell, isUsed: false })
  expect((await getGame()).categories[0]?.questions[0]?.isUsed).toBe(false)
})

it('resets scores and used questions but keeps questions and team names', async () => {
  const { t, game, getGame, getCategoryId, getTeamId } = await startGame()
  const cell = { ...game, categoryId: await getCategoryId(0), row: 0 }
  const teamId = await getTeamId(0)
  await t.mutation(api.board.saveQuestion, { ...cell, ...norway })
  await t.mutation(api.board.setQuestionUsed, { ...cell, isUsed: true })
  await t.mutation(api.teams.renameTeam, { ...game, teamId, name: 'Oslo' })
  await t.mutation(api.teams.setScore, { ...game, teamId, score: 700 })

  await t.mutation(api.games.reset, game)

  const { categories, teams } = await getGame()
  expect(categories[0]?.questions[0]).toEqual({ ...norway, isUsed: false })
  expect(teams[0]).toMatchObject({ name: 'Oslo', score: 0 })
})

it('duplicates the saved board with fresh teams and independent play and edits', async () => {
  const { t, game, getGame, getCategoryId, getTeamId } = await startGame()
  const cell = { ...game, categoryId: await getCategoryId(0), row: 2 }
  const song = { trackId: '1234567890123456789012' }
  await t.mutation(api.board.addRow, game)
  await t.mutation(api.board.saveQuestion, { ...cell, ...norway, song })
  await t.mutation(api.board.setQuestionUsed, { ...cell, isUsed: true })
  await t.mutation(api.games.setAscendingOrder, { ...game, requiresAscendingOrder: true })
  await t.mutation(api.games.play, { ...game, action: { type: 'end' } })
  const teamId = await getTeamId(0)
  await t.mutation(api.teams.renameTeam, { ...game, teamId, name: 'Blue' })
  await t.mutation(api.teams.setScore, { ...game, teamId, score: 700 })
  const source = await getGame()
  const copy = await t.mutation(api.games.duplicate, game)
  expect(copy.code).not.toBe(game.code)
  expect(copy).toMatchObject({ capacity: 30, filled: 1, used: 0, teams: ['Team 1', 'Team 2'] })
  const saved = await t.query(api.games.get, { serverKey, code: copy.code })
  expect(saved?.play).toBeUndefined()
  expect(saved?.requiresAscendingOrder).toBe(true)
  expect(saved?.teams).toMatchObject([
    { name: 'Team 1', score: 0 },
    { name: 'Team 2', score: 0 },
  ])
  expect(saved?.categories[0]?.questions).toEqual([
    null,
    null,
    { ...norway, song, isUsed: false },
    null,
    null,
    null,
  ])
  await t.mutation(api.board.clearQuestion, { ...cell, code: copy.code })
  expect(await getGame()).toEqual(source)
})

it('lists newest games first and deletes only confirmed games with the server key', async () => {
  const { t, game, getGame } = await startGame()
  const second = await t.mutation(api.games.create, { serverKey })
  const third = await t.mutation(api.games.create, { serverKey })
  const args = { serverKey, cursor: null }
  await expect(t.query(api.games.directory, { ...args, serverKey: 'bad' })).rejects.toThrow()
  const { page } = await t.query(api.games.directory, args)
  expect(page.map((row) => row.code)).toEqual([third, second, game.code])
  expect(page[0]).toMatchObject({ filled: 0, used: 0, capacity: 25, teams: ['Team 1', 'Team 2'] })
  const targets = page.slice(0, 2).map(({ code, createdAt }) => ({ code, createdAt }))
  await expect(t.mutation(api.games.remove, { serverKey: 'bad', targets })).rejects.toThrow()
  await t.mutation(api.games.remove, { serverKey, targets })
  expect(await t.query(api.games.get, { serverKey, code: second })).toBeNull()
  expect(await t.query(api.games.get, { serverKey, code: third })).toBeNull()
  expect((await getGame()).code).toBe(game.code)
})

it('blocks login after five failed attempts across requests', async () => {
  const { t } = await startGame()
  for (let i = 0; i < 5; i++)
    expect(await t.mutation(api.access.allowLogin, { serverKey, failed: true })).toBe(true)
  expect(await t.mutation(api.access.allowLogin, { serverKey, failed: false })).toBe(false)
})

const imageBytes = {
  type: 'image/webp' as const,
  bytes: Uint8Array.from(atob('UklGRiIAAABXRUJQVlA4IBYAAAAwAQCdASoBAAEADsD+JaQAA3AAAAAA'), (c) =>
    c.charCodeAt(0),
  ).buffer,
}

const image = { ...imageBytes, size: { width: 1, height: 1 } }

it('creates no duplicate if a saved image is missing', async () => {
  const { t, game, getGame, getCategoryId } = await startGame()
  const cell = { ...game, categoryId: await getCategoryId(0), row: 0 }
  await t.mutation(api.board.saveQuestion, { ...cell, ...norway, image, answerImage: image })
  const id = (await getGame()).categories[0]?.questions[0]?.answerImageId
  if (!id) throw new Error('Missing answer image')
  await t.run((ctx) => ctx.storage.delete(id))
  await expect(t.mutation(api.games.duplicate, game)).rejects.toThrow('Image unavailable')
  expect((await t.query(api.games.directory, { serverKey, cursor: null })).page).toHaveLength(1)
})

it('keeps both images available through edits and deletion of earlier copies', async () => {
  const { t, game, getCategoryId } = await startGame()
  const cell = { ...game, categoryId: await getCategoryId(0), row: 0 }
  await t.mutation(api.board.saveQuestion, { ...cell, ...norway, image, answerImage: image })
  const first = await t.mutation(api.games.duplicate, game)
  const { code } = await t.mutation(api.games.duplicate, { serverKey, code: first.code })
  await t.mutation(api.board.clearQuestion, cell)
  await t.mutation(api.games.remove, {
    serverKey,
    targets: [{ code: first.code, createdAt: first.createdAt }],
  })
  const question = (await t.query(api.games.get, { serverKey, code }))?.categories[0]?.questions[0]
  for (const revision of [question?.imageRevision, question?.answerImageRevision]) {
    if (!revision) throw new Error('Missing image revision')
    expect(await t.mutation(api.board.getImage, { ...cell, code, revision })).toEqual(imageBytes)
  }
})

it('saves an image alone and only reads it through its game and cell', async () => {
  const { t, game, getGame, getCategoryId } = await startGame()
  const cell = { ...game, categoryId: await getCategoryId(0), row: 0 }
  await t.mutation(api.board.saveQuestion, { ...cell, question: '', answer: 'Oslo', image })
  const revision = (await getGame()).categories[0]?.questions[0]?.imageRevision
  if (!revision) throw new Error('Missing revision')
  const request = { ...cell, revision }
  expect(await t.mutation(api.board.getImage, request)).toEqual(imageBytes)
  await expect(t.mutation(api.board.getImage, { ...request, serverKey: 'wrong' })).rejects.toThrow(
    'server key',
  )
  await expect(t.mutation(api.board.getImage, { ...request, code: 'NOGAME' })).rejects.toThrow(
    'No game',
  )
  await t.mutation(api.board.saveQuestion, { ...cell, question: '', answer: 'Bergen' })
  expect((await getGame()).categories[0]?.questions[0]?.imageSize).toEqual(image.size)
  await expect(
    t.mutation(api.board.saveQuestion, { ...cell, question: ' ', answer: 'Bergen', image: null }),
  ).rejects.toThrow()
  expect(await t.mutation(api.board.getImage, request)).toEqual(imageBytes)
})

it.each(['replace', 'remove', 'clear', 'row', 'category', 'game'])(
  'deletes the old file on %s',
  async (operation) => {
    const { t, game, getCategoryId, getGame } = await startGame()
    const cell = { ...game, categoryId: await getCategoryId(0), row: 0 }
    await t.mutation(api.board.saveQuestion, { ...cell, ...norway, image })
    const id = (await getGame()).categories[0]?.questions[0]?.imageId
    if (!id) throw new Error('Missing image')
    if (operation === 'game') {
      const { page } = await t.query(api.games.directory, { serverKey, cursor: null })
      const targets = page.map(({ code, createdAt }) => ({ code, createdAt }))
      await t.mutation(api.games.remove, {
        serverKey,
        targets: targets.map((target) => ({ ...target, createdAt: 0 })),
      })
      expect((await getGame()).code).toEqual(game.code)
      await t.mutation(api.games.remove, { serverKey, targets })
    }
    if (operation === 'row') await t.mutation(api.board.deleteRow, { ...game, row: 0 })
    if (operation === 'category')
      await t.mutation(api.board.deleteCategory, { ...game, categoryId: cell.categoryId })
    if (operation === 'clear') await t.mutation(api.board.clearQuestion, cell)
    if (operation === 'remove')
      await t.mutation(api.board.saveQuestion, { ...cell, ...norway, image: null })
    if (operation === 'replace')
      await t.mutation(api.board.saveQuestion, { ...cell, ...norway, image })
    expect(await t.run((ctx) => ctx.storage.get(id))).toBeNull()
  },
)

it('rejects a disguised GIF without replacing the question', async () => {
  const { t, game, getGame, getCategoryId } = await startGame()
  const cell = { ...game, categoryId: await getCategoryId(0), row: 0 }
  await t.mutation(api.board.saveQuestion, { ...cell, ...norway, image })
  const revision = (await getGame()).categories[0]?.questions[0]?.imageRevision
  if (!revision) throw new Error('Missing revision')
  const request = { ...cell, revision }
  await expect(
    t.mutation(api.board.saveQuestion, {
      ...cell,
      ...norway,
      image: { ...image, bytes: new TextEncoder().encode('GIF89a').buffer },
    }),
  ).rejects.toThrow()
  expect(await t.mutation(api.board.getImage, request)).toEqual(imageBytes)
})

it('saves a song without timestamps and lets the host remove it without deleting the question', async () => {
  const { t, game, getGame, getCategoryId } = await startGame()
  const cell = { ...game, categoryId: await getCategoryId(0), row: 0 }
  const song = { trackId: '0123456789abcdefghijkl' }
  await t.mutation(api.board.saveQuestion, { ...cell, ...norway, song })
  expect((await getGame()).categories[0]?.questions[0]?.song).toEqual(song)
  await t.mutation(api.board.saveQuestion, { ...cell, ...norway })
  expect((await getGame()).categories[0]?.questions[0]).toEqual({ ...norway, isUsed: false })
})

it('rejects a malformed Spotify track ID', async () => {
  const { t, game, getCategoryId } = await startGame()
  const cell = { ...game, categoryId: await getCategoryId(0), row: 0 }
  const song = { trackId: 'invalid' }
  await expect(t.mutation(api.board.saveQuestion, { ...cell, ...norway, song })).rejects.toThrow(
    'Enter a Spotify track link.',
  )
})

it('never serves another clue after a row shifts', async () => {
  const { t, game, getCategoryId, getGame } = await startGame()
  const cell = { ...game, categoryId: await getCategoryId(0), row: 0 }
  const song = { trackId: '0123456789abcdefghijkl' }
  await t.mutation(api.board.saveQuestion, { ...cell, ...norway, image, song })
  await t.mutation(api.board.saveQuestion, { ...cell, ...norway, row: 1, image })
  const first = (await getGame()).categories[0]?.questions[0]
  const revision = first?.imageRevision
  expect(revision).toBeTruthy()
  expect(first?.song).toEqual(song)
  if (!revision) throw new Error('Missing revision')
  await t.mutation(api.board.deleteRow, { ...game, row: 0 })
  expect(await t.mutation(api.board.getImage, { ...cell, revision })).toBeNull()
})

it('enforces ascending order across gaps, undo, mid-game changes and reset', async () => {
  const { t, game, getGame, getCategoryId } = await startGame()
  const categoryId = await getCategoryId(0)
  const open = (row: number, id: string) =>
    t.mutation(api.games.play, { ...game, action: { type: 'open', categoryId, row, id } })
  for (const row of [1, 3]) {
    await t.mutation(api.board.saveQuestion, { ...game, categoryId, row, ...norway })
  }
  await open(3, 'before')
  await t.mutation(api.games.setAscendingOrder, { ...game, requiresAscendingOrder: true })
  expect((await getGame()).play).toMatchObject({ id: 'before' })
  await t.mutation(api.games.play, { ...game, action: { type: 'close', id: 'before' } })
  await open(3, 'locked')
  expect((await getGame()).play).toBeUndefined()

  const lower = { ...game, categoryId, row: 1 }
  await open(1, 'first')
  await t.mutation(api.board.setQuestionUsed, { ...lower, id: 'first', isUsed: true })
  await open(3, 'next')
  expect((await getGame()).play).toMatchObject({ id: 'next' })
  await open(1, 'review')
  await t.mutation(api.board.setQuestionUsed, { ...lower, id: 'review', isUsed: false })
  await open(3, 'locked-again')
  expect((await getGame()).play).toBeUndefined()
  await t.mutation(api.games.reset, game)
  expect((await getGame()).requiresAscendingOrder).toBe(true)
  await t.mutation(api.games.setAscendingOrder, { ...game, requiresAscendingOrder: false })
  await open(3, 'free')
  expect((await getGame()).play).toMatchObject({ id: 'free' })
})

it('shares play state and ignores actions from a previous opening', async () => {
  const { t, game, getGame, getCategoryId, getTeamId } = await startGame()
  const cell = { categoryId: await getCategoryId(0), row: 1 }
  await t.mutation(api.board.saveQuestion, { ...game, ...cell, ...norway })
  const play = (id: string) =>
    t.mutation(api.games.play, { ...game, action: { type: 'open', ...cell, id } })
  await play('first')
  await play('second')
  await t.mutation(api.games.play, { ...game, action: { type: 'reveal', id: 'first' } })
  await t.mutation(api.board.setQuestionUsed, { ...game, ...cell, id: 'first', isUsed: true })
  const score = { ...game, teamId: await getTeamId(0), amount: 200 }
  await t.mutation(api.teams.changeScore, { ...score, id: 'first' })
  expect((await getGame()).play).toEqual({
    ...cell,
    id: 'second',
    type: 'question',
    revealed: false,
  })
  expect((await getGame()).categories[0]?.questions[1]?.isUsed).toBe(false)
  await Promise.all([1, 2].map(() => t.mutation(api.teams.changeScore, { ...score, id: 'second' })))
  expect((await getGame()).teams[0]?.score).toBe(400)
  await t.mutation(api.games.play, { ...game, action: { type: 'reveal', id: 'second' } })
  await t.mutation(api.board.saveQuestion, { ...game, ...cell, ...norway, answer: 'Updated' })
  await t.mutation(api.board.deleteRow, { ...game, row: 0 })
  expect((await getGame()).play).toMatchObject({ row: 0, revealed: true })
  await t.mutation(api.board.clearQuestion, { ...game, ...cell, row: 0 })
  expect((await getGame()).play).toBeUndefined()
  await t.mutation(api.games.play, { ...game, action: { type: 'end' } })
  expect((await getGame()).play).toEqual({ type: 'ranking' })
  await t.mutation(api.games.reset, game)
  expect((await getGame()).play).toBeUndefined()
  expect((await getGame()).teams[0]?.score).toBe(0)
})

it('keeps the editor category ID and rejects stale edits after creation', async () => {
  const { t, game, getGame, getCategoryId } = await startGame()
  const version = (await getGame()).version
  const categoryId = crypto.randomUUID()
  await expect(
    t.mutation(api.board.addCategory, { ...game, categoryId: await getCategoryId(0) }),
  ).rejects.toThrow('Duplicate category')
  await t.mutation(api.board.addCategory, { ...game, categoryId, version })
  expect((await getGame()).categories.at(-1)?.id).toBe(categoryId)
  await expect(t.mutation(api.board.addRow, { ...game, version })).rejects.toThrow('Game changed')
})

it('moves whole categories in either direction and rejects stale moves', async () => {
  const { t, game, getGame, getCategoryId } = await startGame()
  const categoryId = await getCategoryId(2)
  await t.mutation(api.board.saveQuestion, { ...game, categoryId, row: 1, ...norway })
  const before = await getGame()
  const [first, second, third, ...rest] = before.categories
  const move = { ...game, categoryId, toIndex: 0, version: before.version }
  await t.mutation(api.board.moveCategory, move)
  await expect(t.mutation(api.board.moveCategory, move)).rejects.toThrow('Game changed')
  const moved = await getGame()
  expect(moved.categories).toEqual([third, first, second, ...rest])
  await t.mutation(api.board.moveCategory, { ...move, toIndex: 2, version: moved.version })
  expect((await getGame()).categories).toEqual(before.categories)
})

it('moves a question to an empty row and swaps it with an open question', async () => {
  const { t, game, getGame, getCategoryId } = await startGame()
  const cell = { ...game, categoryId: await getCategoryId(0), row: 0 }
  await t.mutation(api.board.saveQuestion, { ...cell, ...norway })
  await t.mutation(api.board.setQuestionUsed, { ...cell, isUsed: true })
  const version = (await getGame()).version
  await t.mutation(api.board.moveQuestion, { ...cell, toRow: 2, version })
  expect((await getGame()).categories[0]?.questions[0]).toBeNull()

  const france = { question: 'Capital of France?', answer: 'Paris' }
  await t.mutation(api.board.saveQuestion, { ...cell, ...france })
  await t.mutation(api.games.play, {
    ...game,
    action: { type: 'open', categoryId: cell.categoryId, row: 0, id: 'first' },
  })
  const swap = { ...cell, row: 2, toRow: 0, version: (await getGame()).version }
  await t.mutation(api.board.moveQuestion, swap)
  await expect(t.mutation(api.board.moveQuestion, swap)).rejects.toThrow('Game changed')
  const saved = await getGame()
  expect(saved.categories[0]?.questions[0]).toEqual({ ...norway, isUsed: true })
  expect(saved.categories[0]?.questions[2]).toEqual({ ...france, isUsed: false })
  expect(saved.play).toMatchObject({ row: 2, id: 'first' })
})

it('rejects an empty source or a missing destination without changing the board', async () => {
  const { t, game, getGame, getCategoryId } = await startGame()
  const cell = { ...game, categoryId: await getCategoryId(0), row: 0 }
  await t.mutation(api.board.saveQuestion, { ...cell, ...norway })
  const before = await getGame()
  await expect(
    t.mutation(api.board.moveQuestion, { ...cell, row: 1, toRow: 0, version: before.version }),
  ).rejects.toThrow('No question')
  await expect(
    t.mutation(api.board.moveQuestion, { ...cell, toRow: 5, version: before.version }),
  ).rejects.toThrow('No such row')
  expect(await getGame()).toEqual(before)
})

it('keeps the image and song available at the new point value', async () => {
  const { t, game, getGame, getCategoryId } = await startGame()
  const cell = { ...game, categoryId: await getCategoryId(0), row: 0 }
  const song = { trackId: '0123456789abcdefghijkl' }
  await t.mutation(api.board.saveQuestion, { ...cell, ...norway, image, song })
  const before = await getGame()
  const revision = before.categories[0]?.questions[0]?.imageRevision
  if (!revision) throw new Error('Missing revision')

  await t.mutation(api.board.moveQuestion, { ...cell, toRow: 3, version: before.version })

  expect(await t.mutation(api.board.getImage, { ...cell, revision })).toBeNull()
  expect(await t.mutation(api.board.getImage, { ...cell, row: 3, revision })).toEqual(imageBytes)
  expect((await getGame()).categories[0]?.questions[3]?.song).toEqual(song)
})

it('keeps clue and answer images independent and requires an answer after removal', async () => {
  const { t, game, getGame, getCategoryId } = await startGame()
  const cell = { ...game, categoryId: await getCategoryId(0), row: 0 }
  const fields = { ...cell, question: '', answer: '' }
  await t.mutation(api.board.saveQuestion, { ...fields, image, answerImage: image })
  const saved = (await getGame()).categories[0]?.questions[0]
  if (!saved?.answerImageRevision || !saved.imageRevision) throw new Error('Missing images')
  const request = { ...cell, revision: saved.answerImageRevision }
  await expect(
    t.mutation(api.board.saveQuestion, { ...fields, answerImage: null }),
  ).rejects.toThrow()
  expect(await t.mutation(api.board.getImage, request)).toEqual(imageBytes)
  await t.mutation(api.board.saveQuestion, { ...fields, answer: 'Oslo', answerImage: null })
  expect(await t.mutation(api.board.getImage, request)).toBeNull()
  expect(await t.mutation(api.board.getImage, { ...cell, revision: saved.imageRevision })).toEqual(
    imageBytes,
  )
})
