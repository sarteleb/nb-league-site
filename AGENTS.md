# AGENTS.md

## Repo status
- Static, no-build site: `index.html` plus plain-JS files. `app.js` loads the league name; `bracket.js` renders the winners playoff bracket; `leaderboard.js` handles the Brackets/Leaderboards tabs and builds all-time leaderboards from the `previous_league_id` chain.
- No package manifest, lockfile, bundler, test, or lint config exists.
- League ID `1365357949467230208` is hardcoded in `app.js`, `bracket.js`, and `leaderboard.js` — update all three if it changes.

## Running
- No build step. Open `index.html`, or serve the folder (e.g. `python -m http.server`) and open `http://localhost:8000` so browser `fetch` is not blocked on `file://`.
- Data comes from `https://api.sleeper.app/v1/league/<league_id>`: league object, `/users`, `/rosters`, `/winners_bracket`. Team names live in `users[].metadata.team_name`; map bracket `roster_id` via `rosters[].roster_id` -> `owner_id` -> `user_id`.

## Conventions
- Plain HTML, CSS, vanilla JS only. No frameworks, no build step, no new dependencies without asking.
- Keep files small and separate: one JS file per page or feature.
- Scripts are classic (non-module) and share global scope. Wrap feature scripts in an IIFE to avoid top-level `const` collisions (see `bracket.js`).
- Never run `git commit` or `git push`; the user does that.

## Verifying
- No test/lint suite. Syntax-check with `node --check <file>.js`.
- Confirm API shapes before coding, e.g. `Invoke-RestMethod https://api.sleeper.app/v1/league/1365357949467230208/winners_bracket`.
