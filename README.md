# Jeopardy

Create a Jeopardy game, get a code, and use the code to build a board with categories and questions.

Built with TanStack Start with server-side rendering, shadcn/ui on Tailwind CSS, and T3 Env.

## Local development

Install [Mise](https://mise.jdx.dev/) and run these commands from the repository root. Mise installs the Node and pnpm versions pinned in [mise.toml](mise.toml).

```sh
mise install
mise exec -- pnpm install --frozen-lockfile
mise exec -- pnpm dev
```

With Mise activated in your shell, you can omit `mise exec --`. Open http://localhost:3000. When upgrading pnpm, update both `mise.toml` and the `packageManager` field in `package.json`.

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
- `src/env`: validated environment variables. `VITE_APP_NAME` defaults to `Jeopardy`.

See [docs/CODING_STANDARDS.md](docs/CODING_STANDARDS.md) for the rules on where code belongs.

## Agent skills

From the repository root, run `apm install --frozen` using [APM](https://microsoft.github.io/apm/). This installs the [selected skills](apm.yml) for Claude Code, OpenCode, and Codex.

Start with `/grill-with-docs` in Claude Code, `@grill-with-docs` in OpenCode, or `$grill-with-docs` in Codex. The workflow uses `to-spec` and `to-tickets` for larger changes, `implement` and `code-review` to build and review the work, and `pr` to prepare a pull request.
