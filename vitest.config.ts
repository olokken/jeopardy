import { defineConfig } from 'vitest/config'

// Separate from vite.config.ts, whose app and server plugins the tests do not need.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    include: ['src/**/*.test.ts', 'convex/**/*.test.ts'],
    env: { SERVER_KEY: 'test-server-key' },
  },
})
