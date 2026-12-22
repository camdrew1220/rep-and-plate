# Rep & Plate

A personal fitness tracker for one person's iPhone: an installable web app (PWA) on GitHub Pages at
https://camdrew1220.github.io/rep-and-plate/. Plain HTML, CSS and ES modules. No frameworks, npm packages or bundling.

Read DATA.md before touching stored data, and DECISIONS.md for why things are the way they are.

## Commands

- `node --test tests/`: all logic tests.
- `node tools/stamp-sw.mjs`: **run after changing any app file** (index.html, manifest, css/, js/, icons/). It writes the
  file list and version into sw.js. Without it phones never get the change, and a test fails.
- `node tests/browser/check.mjs [folder]`: shell, settings, backup, offline and update checks in headless Chromium at
  390×844, with screenshots. `tests/browser/harness.mjs` has the pieces for checking other screens.
- `node tests/browser/<tab>.mjs [folder]` (food, workouts, today, progress): the same kind of check for those tabs.
- `node tests/browser/days.mjs [folder]`: uses all tabs together for eight simulated days, mostly offline, then restores a backup.
- `node tools/make-icons.mjs`: redraws the icons.
- To run the app: `python3 -m http.server` here, then open http://localhost:8000/. Offline caching is off on localhost
  unless the address has `?sw`.

## Layout

- `js/views/<tab>.js`, `css/<tab>.css`: one screen each (today, food, workouts, progress, settings). Large screens can add
  more files beside them.
- `js/<area>.js`: logic with no browser APIs, tested in `tests/<area>.test.js`. Now: dates, targets, totals, schema, backup,
  food, habits (streaks, nudges, next workout), progress, charts.
- `js/views/food-entry.js`: `openAddFood({ type, date })` opens the add form over any screen.
- `js/workouts.js` (logic) and `js/workout-seed.js` (built-in exercises and templates); `js/rest-timer.js` (browser). Addresses are
  listed at the top of js/views/workouts.js.
- `js/db.js`: the only file that uses IndexedDB. `js/schema.js`: record rules and migrations.
- `js/ui.js` (elements, headers, number inputs, sheets, toasts), `js/router.js`, `js/icons.js`, `js/pwa.js`, `js/app.js` (startup).
- `css/base.css` (variables, type), `css/components.css` (cards, rows, buttons, fields, sheets, bars).
- `tests/sample-data.js`: made-up data. Never put real-looking personal data anywhere else.

## Conventions

- A view is `{ id, title, mount(page, { path, query, from, today, signal }) }`. `mount` may be async and fills `page` before it is
  on screen, so it can't measure sizes there. Addresses look like `#/food/history?type=dinner`; `path` is `['history']`.
- Pass `signal` to `db.onChange` and `addEventListener` so they stop when the page is left.
- Build DOM with `h()`. Never put stored text into innerHTML.
- Days are local `YYYY-MM-DD` keys: use js/dates.js, never `toISOString()`. Weeks start on Sunday.
- Judge a day by the targets of that day: `targetsOn(history, day)`.
- The page can reload for an update, or redraw at midnight, when it returns to the front and no sheet or field is open. Save
  work in progress (such as an unfinished workout or a running rest timer) as it happens.
- Use the CSS variables. `--calories`, `--protein` and `--water` mean only those three things. Tap targets are at least
  40px high, and field text at least 16px.
- Relative paths only. No requests to other sites (index.html blocks them).
- Record meaningful decisions, and why, in DECISIONS.md under your area.

## Git

Work on a branch and open a pull request. Before merging: merge the latest main, run the stamp and the tests, and check
the app has no console errors. A conflict in sw.js inside the GENERATED block is fixed by running the stamp again.
Then merge your own pull request. Never force-push main.
