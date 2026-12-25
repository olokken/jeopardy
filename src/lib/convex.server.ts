import { ConvexHttpClient } from 'convex/browser'
import { env } from '@/env/server'

export const convex = new ConvexHttpClient(env.VITE_CONVEX_URL)
