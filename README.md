# Jeopardy

Create a Jeopardy game, get a code, and use the code to build a board with categories and questions. Then play it on one shared screen, with a host who opens questions and keeps score.

Built with TanStack Start with server-side rendering, shadcn/ui on Tailwind CSS, T3 Env, and [Convex](https://convex.dev) for storage.

## Local development

Install [Mise](https://mise.jdx.dev/) and run these commands from the repository root. Mise installs the Node and pnpm versions pinned in [mise.toml](mise.toml).

```sh
mise install
mise exec -- pnpm install --frozen-lockfile
mise exec -- pnpm exec convex dev
```

Leave Convex running. It creates `.env.local` on the first run, pushes changes in `convex/`, and lets you choose between a Convex account and a local database. It stops with an error until the server key is set. The app sends this key with every request, and Convex refuses requests without it. Set the same value in both places from a second terminal:

```sh
key=$(openssl rand -hex 32)
echo "SERVER_KEY=$key" >> .env.local
mise exec -- pnpm exec convex env set SERVER_KEY "$key"
```

Then start the app:

```sh
mise exec -- pnpm dev
```

With Mise activated in your shell, you can omit `mise exec --`. Open http://localhost:3000. When upgrading pnpm, update both `mise.toml` and the `packageManager` field in `package.json`.

## Scanning song questions

On a deployed board, scan the question’s QR code to see the start and end times on your phone. Tap **Open in Spotify**, then seek and pause manually. Anyone who scans the code can see the track.

When the board is open on localhost, the QR code opens the track directly in Spotify and the board shows the times. To test the phone page on a trusted Wi-Fi network, run `mise exec -- pnpm dev --host` and open the **Network** URL printed by Vite on the computer displaying the board. Connect the phone to the same network. This makes the development server accessible to other devices on the network.

## Quality checks

Run **`pnpm check`** before handing off a change. The Husky pre-commit hook and PR workflow run the same command.

- `pnpm format:check` checks formatting. Use `pnpm format` to apply fixes.
- `pnpm lint` runs type-aware Oxlint. Warnings and unused disable directives fail the check.
- `pnpm typecheck` checks application code, tests, lint rules, and Vite configuration.
- `pnpm test` runs Vitest. Run a single file with `pnpm test src/app/__tests__/router.test.ts`.
- `pnpm knip` checks for unused files, exports, types, and dependencies.

After changing `src/routes.ts`, run `pnpm dev` or `pnpm build` to regenerate `src/routeTree.gen.ts`, and commit it.

## Project structure

- `src/routes.ts`: every URL and the file that handles it.
- `src/app`: the HTML page around everything.
- `src/features`: one folder per page, with its page file, `components/`, `__tests__/`, and helpers.
- `convex`: the database schema and the functions that read and write it. Commit `convex/_generated`.
- `src/lib`: code that belongs to no feature, such as the Convex client.
- `src/env`: validated environment variables. `VITE_APP_NAME` defaults to `Jeopardy`. `VITE_CONVEX_URL` is required and is built into the server code, so set it before `pnpm build`. `SERVER_KEY` is read when the server runs, and must match the value in the Convex deployment.

See [docs/CODING_STANDARDS.md](docs/CODING_STANDARDS.md) for the rules on where code belongs.

## Agent skills

From the repository root, run `apm install --frozen` using [APM](https://microsoft.github.io/apm/). This installs the [selected skills](apm.yml) for Claude Code, OpenCode, and Codex.

Start with `/grill-with-docs` in Claude Code, `@grill-with-docs` in OpenCode, or `$grill-with-docs` in Codex. The workflow uses `to-spec` and `to-tickets` for larger changes, `implement` and `code-review` to build and review the work, and `pr` to prepare a pull request.
