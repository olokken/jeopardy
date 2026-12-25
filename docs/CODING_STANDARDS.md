# Coding standards

## Organize code by feature

- Give each page one folder in `src/features`, with its page file, `components/`, `__tests__/`, and helpers. Create a subfolder only when there is something to put in it.
- A feature is something a user can do, such as creating a game or building a board. Technical parts and outside services are not features.
- Keep a helper in the feature it belongs to. Put it in `src/lib` only when it belongs to no feature.
- Features may import from each other, but not in both directions.
- `src/lib` never imports from `src/features`.

## Routes

- List every URL in `src/routes.ts`. The build fails if a file listed there does not exist.
- Use `<Link>` for URLs in the app, so that they are type-checked.

## Server and external services

- Only server code reads or writes stored data and calls external services. It returns the app's own types, so components and hooks do not depend on storage or response formats.
- Do not call `fetch` directly in application code. Load app data through server functions. If the app needs an external service, add one shared client for it in `src/lib` and exempt only that file from the lint rule.
- Do not add a generic provider layer for a single provider.

## Components and files

- Use [shadcn/ui](https://ui.shadcn.com) components and Tailwind CSS. Add a component with `pnpm dlx shadcn@latest add <name>`.
- Never edit the files in `src/components/ui`, apart from automatic formatting. They come from shadcn/ui, and updating a component overwrites them. Pass `className` where the component is used, or wrap it in a component of your own.
- Name files in lowercase with dashes, such as `category-column.tsx`.

## General principles

- Implement the current requirement. Start with concrete code and generalize when actual use cases show what belongs together.
- Skip single-use wrappers that only forward arguments. If similar code serves different purposes or the shared rule is unclear, keep it separate until the pattern is clearer.
- Write code that reads clearly without comments. Before adding a comment, try renaming a variable, simplifying the control flow, or making a constraint explicit in a type or test.
- Reserve comments for essential context the code cannot express, such as an external API constraint that makes an obvious change unsafe. Keep them brief. Skip routine JSDoc, section dividers, and narration. Preserve required tooling directives.
- Give compound conditions a descriptive local name when it makes the business rule easier to read, for example `const isReadyToPlay = board.isComplete && players.length > 0`. Keep the variable close to where it's used.
- Prefer early returns for invalid inputs, unmet prerequisites, and other cases that end the operation. Keep the main path at the top level. Use `if/else` when it makes two related outcomes easier to compare.
- Prefer `const` and immutable transformations. Treat function arguments as read-only by default. Mutating data created inside the function is fine when it makes the code clearer or improves performance.
- Prefer named types for shared domain concepts. Use indexed access when a type should track a specific property.
- Narrow values instead of using casts or non-null assertions. Use `as const` to preserve literal types and `satisfies` to check a value against a type.
- Validate structured external data, including server function input, with Zod. Derive named types with `z.infer<typeof schema>` when needed.
- Read browser configuration from `src/env/client.ts` and server-only configuration from `src/env/server.ts`, which you create when the first server variable is needed. Only `src/env/` may access `process.env` or `import.meta.env` directly. In tests, use `vi.mock` to supply fixed values through the environment module before importing the code under test.
- Keep secrets in server code and out of logs, errors, and client responses.
- Let TanStack generate `src/routeTree.gen.ts`.
- Use a `Result<TData, TError>` type for recoverable failures: `{ success: true; data: TData } | { success: false; error: TError }`. Define it in `src/lib/result.ts` when first needed. Choose specific error codes or structured errors for each operation. Check `result.success` before reading `data` or `error`. Let unexpected failures throw.

## Naming

- Reuse the same term for the same concept across files. Keep external field names such as `created_at` in response schemas and use `createdAt` in application code.
- Name booleans so they read naturally in conditions, such as `isDevelopment`, `hasAccess`, `canEdit`, or `shouldRetry`.
- Use camelCase for functions and variables. Name actions with a verb and object, such as `getBoard` or `createGame`.
- Use PascalCase for types and interfaces, such as `Category`. Avoid `ICategory` and `TCategory`. Descriptive generic parameters such as `TData` are fine.
- Give Zod schemas a `Schema` suffix, such as `categorySchema`.
- Use kebab-case for filenames, such as `game-store.server.ts`.

## Imports and types

- Import directly from the module that defines a value or type. Avoid barrel files, including lists of named re-exports.
- Keep types local to their owner. Export a type only when another module needs to name it. Prefer inference for intermediate values and reuse an existing type or schema when it represents the same concept.

## Asynchronous code

- Prefer `async` and `await` for asynchronous work. Return a promise directly when the caller owns the result and error handling. Never discard a promise with `void`.
- Use `try/catch` around awaited work only when you can handle the failure locally. Otherwise let it propagate to the caller.
- Prefer `Promise.all` for independent operations when all results are needed and the work can run safely together. Run operations sequentially when one depends on another, order matters, or rate limits require it.

## React

- Derive values from props and state during rendering instead of storing a second copy in state. Handle user actions in event handlers.
- Reserve `useEffect` for synchronizing with external systems, such as a browser API or a subscription. Clean up subscriptions and timers when the effect ends.
- Avoid `useMemo`, `useCallback`, and `React.memo` by default. Use them when profiling shows a meaningful benefit or a consumer needs a stable reference.
