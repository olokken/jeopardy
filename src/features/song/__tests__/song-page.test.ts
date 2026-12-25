// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { renderPath } from '@/features/game/__tests__/render-path'

vi.mock('@/env/server', () => ({
  env: { VITE_CONVEX_URL: 'http://127.0.0.1:3210', SERVER_KEY: 'test-server-key' },
}))

beforeEach(() => {
  vi.stubGlobal('scrollTo', vi.fn())
})

afterEach(cleanup)

it('shows the scanned range and a link to the track', async () => {
  await renderPath('/song/0123456789abcdefghijkl/00:45/01:05')
  expect(screen.getByText('00:45')).toBeTruthy()
  expect(screen.getByText('01:05')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Open in Spotify' }).getAttribute('href')).toBe(
    'https://open.spotify.com/track/0123456789abcdefghijkl',
  )
})

it('does not offer playback for a malformed range', async () => {
  await renderPath('/song/0123456789abcdefghijkl/00:75/01:05')
  expect(screen.getByText(/Invalid song link/)).toBeTruthy()
  expect(screen.queryByRole('link')).toBeNull()
})
