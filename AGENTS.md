## Plan before implementing

Do not start implementing until the user explicitly instructs you to. Until then, only plan: read code, ask questions, and propose an approach, without editing files. Describing a feature, bug, or idea is a request for a plan. Approval covers only the work it was given for.

## Working on code

Read and follow the [coding standards](docs/CODING_STANDARDS.md) before editing code.

Use the tools pinned in `mise.toml`. In a fresh worktree run `mise install` and `mise exec -- pnpm install --frozen-lockfile`. Without shell activation, prefix the commands below with `mise exec --`, for example `mise exec -- pnpm check`.

- Identify the observable behavior and its acceptance criteria before editing. For a bug, reproduce it with a failing test first. For a behavior change, cover the expected result and a relevant failure case in the feature’s `__tests__/` folder using Vitest.
- Run the focused test as you iterate, for example `pnpm test src/app/__tests__/router.test.ts`. Keep tests deterministic and independent of credentials and live network calls. Assert observable results, not implementation details.
- Follow the nearest existing pattern. Keep changes scoped. Avoid speculative abstractions, pass-through wrappers, and unused options.
- Fix the cause of a failed check. Never weaken a rule or delete a test to get green. If a third-party type forces a lint exception, scope it to one line and explain why.
- Before handing off, run `pnpm check` and review the diff and new files for unrelated changes, duplication, and debug output. Run `pnpm build` for routing, bundling, dependency, or server/client boundary changes. Report what passed and any gaps.

## Agent skills

Use GitHub Issues in `olokken/jeopardy` for specs and tickets. Pass `--repo olokken/jeopardy` to `gh issue` commands.

- Publish approved specs and tickets with `gh issue create --title "<title>" --body-file <file>` and label them `ready-for-agent`. If needed, create the label as part of the first approved publication. Read tickets and linked specs with `gh issue view <number> --comments`.
- Link tickets to the spec as sub-issues and record blockers as GitHub issue dependencies. If those relationships are unavailable, use `Part of #<spec>` and `Blocked by: #<ticket>` in the issue body. Start a ticket once its blockers are closed.
- Use one root `GLOSSARY.md` for domain terms and `docs/adr/` for architecture decisions. Read applicable entries when they exist and use `domain-modeling` to capture decisions as they are made.

<!-- BEGIN:convex-agent-rules -->

## This is NOT the Convex you know

<!-- prettier-ignore -->
This version of Convex may differ from your training data: APIs, conventions and
recommended components may all have changed. Before writing any Convex code,
read `node_modules/convex/docs/what-to-use-when.md` first, then the relevant
guide in `node_modules/convex/docs/`. They match the installed version.

<!-- prettier-ignore -->
If your user has no Convex account, `npx convex dev` runs a backend on this
machine only. To put the app online without an account, follow
`node_modules/convex/docs/auth.md`.

`npx convex dev` adds this block back if it's removed, so commit it with your
work.

<!-- To turn this off, run npx convex ai-files disable. -->
<!-- END:convex-agent-rules -->
