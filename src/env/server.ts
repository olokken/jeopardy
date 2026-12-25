import { createEnv } from '@t3-oss/env-core'
import { z } from 'zod'

// The Convex CLI chooses the VITE_ name. Only server code uses the URL.
export const env = createEnv({
  server: {
    VITE_CONVEX_URL: z.url(),
    SERVER_KEY: z.string().min(1),
  },
  runtimeEnv: {
    ...import.meta.env,
    SERVER_KEY: process.env.SERVER_KEY,
  },
  emptyStringAsUndefined: true,
})
