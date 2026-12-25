import { createHmac, timingSafeEqual } from 'node:crypto'
import { notFound } from '@tanstack/react-router'
import { getCookie, setCookie, deleteCookie } from '@tanstack/react-start/server'
import { api } from '../../../convex/_generated/api'
import { env } from '@/env/server'
import { convex } from '@/lib/convex.server'
import type { Result } from '@/lib/result'

const cookie = '__Host-game-admin'
const lifetime = 24 * 60 * 60
const options = { secure: true, httpOnly: true, sameSite: 'lax', path: '/' } as const

function password() {
  const value = env.ADMIN_PASSWORD
  if (!value?.trim()) throw notFound()
  return value
}
function digest(value: string) {
  return createHmac('sha256', env.SERVER_KEY).update(value).digest()
}
function signature(expires: string) {
  return digest(JSON.stringify(['admin', password(), expires])).toString('base64url')
}
export function hasAccess() {
  const token = getCookie(cookie) ?? ''
  const [expires = '', provided] = token.split('.')
  const expected = signature(expires)
  return (
    Number(expires) > Date.now() &&
    provided !== undefined &&
    timingSafeEqual(digest(token), digest(expires + '.' + expected))
  )
}
export function requireAdmin() {
  if (!hasAccess()) throw notFound()
}
export async function login(input: string): Promise<Result<null, 'limited' | 'invalid'>> {
  const failed = !timingSafeEqual(digest(input), digest(password()))
  const allowed = await convex.mutation(api.access.allowLogin, {
    serverKey: env.SERVER_KEY,
    failed,
  })
  if (!allowed) return { success: false, error: 'limited' }
  if (failed) return { success: false, error: 'invalid' }
  const expires = String(Date.now() + lifetime * 1000)
  setCookie(cookie, expires + '.' + signature(expires), { ...options, maxAge: lifetime })
  return { success: true, data: null }
}
export function logout() {
  deleteCookie(cookie, options)
}
