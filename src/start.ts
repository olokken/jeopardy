import { createCsrfMiddleware, createStart } from '@tanstack/react-start'

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS'])

// Rejects cross-site server function calls and cross-site form posts
// (for example to /auth/logout and future write actions).
const csrfMiddleware = createCsrfMiddleware({
  filter: (ctx) => ctx.handlerType === 'serverFn' || !SAFE_METHODS.has(ctx.request.method),
})

export const startInstance = createStart(() => ({
  requestMiddleware: [csrfMiddleware],
}))
