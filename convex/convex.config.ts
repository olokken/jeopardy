import { defineApp } from 'convex/server'
import { v } from 'convex/values'

export default defineApp({ env: { SERVER_KEY: v.string() } })
