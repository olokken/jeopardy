# Jeopardy

[**Open Jeopardy**](https://jeopardy-iota-orcin.vercel.app)

Build a custom trivia board and host a game for teams. Run the game from your phone or laptop while the audience follows the board and scores on a second screen.

## Host a game

1. Select **Create game** and save the game code. Use **Open game** to return to the board later.
2. Name your teams and categories, then add questions and answers. You can include images or link a Spotify track for a music round.
3. Select **Open display** and put the read-only view on a TV or projector.
4. Select **Play** on your device. Open questions, reveal answers, and update team scores. The display follows along automatically.

Keep the game code private. Anyone with the code can see the answers and edit the game.

## Local development

The app uses TanStack Start for server-side rendering, shadcn/ui and Tailwind CSS for the interface, T3 Env for configuration, and [Convex](https://convex.dev) for storage.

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

Add a Spotify track link to a question. During play, scan the QR code to open the track directly in Spotify, even when the board runs on localhost. Anyone who scans the code can see the track.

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

## Game administration

Set a strong, unique `ADMIN_PASSWORD` in the app server’s `.env` or hosting environment and restart the server. Open `/admin` directly over HTTPS or on localhost. A missing or blank password returns 404. Changing the password invalidates existing sessions. Sessions last 24 hours, and five failed attempts block sign-in for the rest of a shared one-minute window.

The directory loads game summaries when opened. Reload to see changes from other users. Deleting games permanently removes their boards, teams and scores.
