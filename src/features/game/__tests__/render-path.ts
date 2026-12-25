import { RouterProvider, createMemoryHistory } from '@tanstack/react-router'
import { render } from '@testing-library/react'
import { createElement } from 'react'
import { getRouter } from '@/router'

export async function renderPath(path: string) {
  const router = getRouter()
  router.update({ history: createMemoryHistory({ initialEntries: [path] }) })
  await router.load()
  render(createElement(RouterProvider, { router }), { container: document })
  return router
}
