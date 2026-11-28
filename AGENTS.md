# AGENTS.md

## Repo status
- Fresh scaffold: only `README.md` exists. No source, package manifest, lockfile, build/test/lint config, CI, or `opencode.json` yet.
- Single commit (`Initial commit`) on `main`. Do not assume a framework, package manager, or directory layout.

## Working here
- Do not invent build/test/lint commands — none are defined. If you add tooling, record the exact commands here.
- Verify the tree before assuming structure: `git ls-files` (tracked) or list the directory.
- `README.md` only states the purpose: website for The NB League Fantasy League.

## When adding a stack
- Commit a real manifest/lockfile and the relevant config (formatter, linter, typecheck, test) together.
- Update this file with: install, dev, build, test, single-test, lint, and typecheck commands plus any env setup.

# Project rules
- Plain HTML, CSS, vanilla JS only. No frameworks, no build step.
- Data comes from the Sleeper API (docs.sleeper.com). Never invent endpoints.
- Keep files small and separate: one JS file per page or feature.
- Do not install new dependencies without asking.
- Never run git commit or git push; I do those myself.