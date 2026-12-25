import { expect, it, vi, afterEach } from 'vitest'
const env = vi.hoisted(() => ({ ADMIN_PASSWORD: 'secret', SERVER_KEY: 'server' }))
import { login, requireAdmin, logout } from '../access.server'

let cookie: string | undefined
vi.mock('@/env/server', () => ({ env }))
vi.mock('@/lib/convex.server', () => ({ convex: { mutation: async () => true } }))
vi.mock('@tanstack/react-start/server', () => ({
  getCookie: () => cookie,
  setCookie: (_: string, value: string) => {
    cookie = value
  },
  deleteCookie: () => {
    cookie = undefined
  },
}))
afterEach(() => {
  cookie = undefined
  env.ADMIN_PASSWORD = 'secret'
  vi.useRealTimers()
})

it('rejects wrong credentials and invalidates access on logout, rotation and expiry', async () => {
  vi.useFakeTimers()
  expect((await login('wrong')).success).toBe(false)
  expect(requireAdmin).toThrow()
  expect((await login('secret')).success).toBe(true)
  expect(requireAdmin).not.toThrow()
  logout()
  expect(requireAdmin).toThrow()
  await login('secret')
  env.ADMIN_PASSWORD = 'changed'
  expect(requireAdmin).toThrow()
  await login('changed')
  vi.advanceTimersByTime(86_400_000)
  expect(requireAdmin).toThrow()
})
it('disables access even with an existing cookie when the password is blank', async () => {
  await login('secret')
  env.ADMIN_PASSWORD = '  '
  expect(requireAdmin).toThrow()
  await expect(login('  ')).rejects.toThrow()
})
