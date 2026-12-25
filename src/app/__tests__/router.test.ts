import { RouterProvider, createMemoryHistory } from '@tanstack/react-router'
import { createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { expect, it } from 'vitest'
import { getRouter } from '@/router'

async function renderPath(path: string) {
  const router = getRouter()
  router.update({ history: createMemoryHistory({ initialEntries: [path] }) })
  await router.load()
  return renderToString(createElement(RouterProvider, { router }))
}

it('shows the home page at the root URL', async () => {
  await expect(renderPath('/')).resolves.toContain('Create a game, get a code')
})

it('does not show the home page at an unknown URL', async () => {
  const html = await renderPath('/unknown')
  expect(html).toContain('Not Found')
  expect(html).not.toContain('Create a game, get a code')
})
