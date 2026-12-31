# Status

## Build progress

All nine phases of `docs/plan.md` are built. What is left is the manual pass that only a person can do (below).

- Phase 0 to 1: spec and stack fixes, the foundation, the test harness and the requirement check.
- Phase 2: sample data and the seed command (`npm run seed`, `npm run seed -- --empty`).
- Phase 3: the rules and the API, with every rule R-1 to R-11 tested in pytest.
- Phase 4 to 5: the design system, the shell, and the organizations, contacts and deals pages with their detail pages and activities.
- Phase 6: the pipeline board, with keyboard and mouse moves and optimistic updates.
- Phase 7: the dashboard, with the range control, the charts, the funnel, follow-ups and recent activity.
- Phase 8: polish and proof: empty and error states, the accessibility scans, layouts at four widths, and the requirement check.

Last full run of `npm test`: Vitest 193 passed, pytest 241 passed, Playwright 106 passed. The dashboard and pipeline were then compared with mockup D at 1600 px (see the deviations below).

## How to run

Needs Node 24 or later, uv, and Google Chrome (for the end-to-end tests). Python 3.15 is pinned in `.python-version`; uv downloads it if it isn't installed. Only macOS has been tested.

```
npm install        # once, needs the internet
uv sync            # once, needs the internet
npm run dev        # API on :8000 and web app on :5173; open http://127.0.0.1:5173
npm test           # requirement check, Vitest, pytest, Playwright
npm run seed       # reset to the sample data (npm run seed -- --empty for an empty database)
npm run api-types  # rebuild the frontend's API types after an endpoint changes
```

`npm run dev` runs the development servers (Vite and uvicorn with reload). There is no production build in the MVP.

`npm test` runs the requirement check for every phase, then Vitest, pytest and Playwright, stopping at the first failure. Unticked manual checks are listed but don't fail it; `npm run check:requirements` is the full check and fails until they are ticked. Both runners reject a leftover `.only`. To run one suite, use `npm run test:web`, `npm run test:api` or `npm run test:e2e`.

The end-to-end tests start their own API and web server on other ports (8210 and 5210 by default), with a temporary database, so they never touch `data/accountable.db` or a running `npm run dev`.

## Manual checks

Four requirements need a person to sign them off (`docs/plan.md`, Proof). A tick means it was checked and how. The two unticked ones are the manual pass below.

- [x] N-1 One command, no internet (2026-12-30, agent: `UV_OFFLINE=1 npm run dev`, then Chrome with every request to another address blocked; dashboard shell loaded, no console errors, fonts served locally; the network itself was not switched off)
- [ ] N-5 Latest Chrome, 1280 px and wider
- [x] N-6 `npm test` runs every suite on its own database (2026-12-30, agent: broke one test in each of Vitest, pytest and Playwright in turn, and `npm test` failed each time; the isolation tests refuse the real database)
- [ ] D-8 The dashboard has the charts and is the most polished screen

### The manual pass (for a person, in Chrome with the console open)

- [ ] Start from a clean checkout with the one documented command, once with the network off, and land on the dashboard.
- [ ] Use every section and every action: add, search, sort, edit and delete on each table; the status filter; moving cards by mouse and keyboard; logging, editing and finishing activities; the 3, 6 and 12 month choices; both reset commands.
- [ ] Look at every screen at 1280, 1440 and 1920 px, and compare the dashboard and pipeline with mockup D (`docs/mockups/mockup-d-combined-dashboard.png` and `mockup-d-combined-pipeline.png`).
- [ ] Check the dashboard's figures against the deals table by hand for one range.
- [ ] Tab through each screen without a mouse.
- [ ] Read the console and the network tab for errors and for requests to other addresses.
- [ ] Ask the demo question: is there a rough screen, a broken action or a number that doesn't add up?

## Success criteria (`docs/intent.md`)

- [ ] 1. Someone non-technical starts it with the one command and lands on the dashboard with sample data. Automated: `start.spec.ts`. A person has to try it.
- [x] 2. Organizations, contacts and deals are added, found, sorted, edited and deleted, and survive a refresh and a restart; the reset commands work. Automated: the organizations, contacts, deals and persistence specs, and `test_seed.py`.
- [x] 3. Contacts filter by status, each record links to what it belongs to, and "No organization" and "No main contact" show. Automated: `contacts.spec.ts`, `deals.spec.ts`, `Timeline.test.tsx`.
- [x] 4. A drag changes stage and probability, the order survives a reload, the totals change at once, and late deals stand out. Automated: `pipeline.spec.ts`, `move.test.ts`, and the 100 ms drop test in `performance.spec.ts`.
- [x] 5. Timelines show activities and stage changes, a deal's activity shows on its main contact, and follow-ups show on the dashboard until done. Automated: `activities.spec.ts`, `dashboard.spec.ts`.
- [x] 6. The dashboard matches the data, reacts to changes, and the 3, 6 and 12 month choices work. Automated: `dashboard.spec.ts`, `test_dashboard.py`.
- [ ] 7. Every screen is sharp, modern and on brand, and the dashboard is visually stunning. Judgement: a person has to look.
- [ ] 8. Someone has used it end to end in a real browser, checked each screen by eye, with no console errors. The manual pass above.
- [ ] 9. It can be demoed to the team without apologizing. The manual pass above.

## Known limits

- Won and Lost columns keep growing: there is no archive, and each column scrolls on its own.
- No database migrations. Tables are created when the database is new. The first schema change after the MVP needs Alembic, as the spec says.
- Development servers only (`npm run dev`). There is no production build.
- Only macOS has been tested. Windows and Linux are untested, though the scripts avoid shell-specific syntax.
- Below 1440 px the pipeline columns can't fit their minimum widths, so the board scrolls sideways inside itself. The drag library logs a development-only warning about the nested scroll container there. Dragging still works.
- The timing checks (1 s to show a page, 100 ms for a drop) were measured on the author's Mac.
- `data/accountable.db` lives in the repository folder (it is gitignored), so a copy of the project carries the data with it.

## Deviations from the plan

- The "No organization" and "No main contact" label tests are in `features/deals/columns.test.tsx`, not `Timeline.test.tsx` as the plan's Proof table says. They test the deal table's cells, which is where those labels show.
- The end-to-end server runs Vite with `--bypass-lock` and its own cache directory. Without these, a second Vite server on the same checkout breaks React with an "Invalid hook call" error, and Vite refuses to start beside `npm run dev`.
- The dialogs start focus on their first field and return focus to the control that opened them (N-4). Radix's default focused the close button.
- Against mockup D at 1600 px, the layout, type, colours and spacing match its CSS. These differ on purpose:
  - The mockup's figures and deal names are typed by hand. The app shows its sample data (spec 3.8), so the open pipeline reads $755,000, not $724,500, and the deal names differ. The counts match.
  - The funnel bands grow to fill the panel, so there is no blank gap above the win rate (the plan allows closing it).
  - The recent activity rows have no edit or delete buttons, as in the mockup. Changes are made on a record's timeline.
  - The sidebar keeps its Collapse button (spec 3.7) below the date, which the mockup doesn't show.
  - Pipeline cards sit 1 px in from the column edge, not flush. The drag library needs a card inside its column's box to move it across columns by keyboard.
  - The mockup's "Drop here" slot and faded card show a drag in progress, so they are not drawn in the static screens.
- `npm test` runs the requirement check with `--tests`: every test link is checked, but unticked manual checks (D-8, N-5) don't fail it. The plan's step 8.6 has `npm test` run the full check, which needs a person's sign-off first, so `npm test` couldn't run any tests until then. The full check is `npm run check:requirements`.

## Ideas for later

- Pipeline: sort the deals in each column, for example by due date so overdue deals show first.

## Setup done before the build

- Brand guidelines moved from `docs/BRAND.md` into the `brand` project skill at `.agents/skills/brand/SKILL.md`. Use it for any UI work.
- `frontend-design` project skill added at `.agents/skills/frontend-design/SKILL.md`. Use it for aesthetic direction, typography, and visual design choices when building or reshaping UI, alongside the `brand` skill.
- `docs/intent.md` refined after an interview: users, deletion rules, default stage probabilities, activity linking, dashboard range, sample data size, browser and accessibility constraints, and the "demo without apologizing" bar.
- `docs/spec.md` written: requirements and design for the MVP, with concerns listed at the top. The five that needed a decision are accepted. `docs/intent.md` and `docs/TECH_STACK.md` now include `npm run seed -- --empty` to start with an empty database.
- Design chosen: dashboard from mockup A with mockup C's hero, pipeline from mockup C (`docs/mockups/mockup-d-combined.html`). `docs/spec.md` updated to match. Mockups A to C stay in `docs/mockups/` for comparison.
- `docs/plan.md` written: the files that change, the order of work in nine phases (0 to 8), the risks, and the proof (unit tests, end-to-end tests and the manual pass). Phase 0 is done: the sample-data counts in `docs/spec.md` 3.8 are fixed, the deal dialog also fills in the close date for Won and Lost, and `openapi-typescript` and `@axe-core/playwright` are added. The backend now uses Python 3.15 (the version installed here) instead of 3.12 in `docs/TECH_STACK.md`. No application code yet.
- `docs/plan.md` now has a requirement coverage table: every one of the 65 IDs in `docs/spec.md` has a phase and a proof (tests, or a manual check for D-8, N-1, N-5 and N-6). Tests will carry their IDs, and a planned `npm run check:requirements` will check the links. Tests were added to the plan for the IDs that had none (navigation, search fields, card content, drop slot, speed, test isolation, the console guard).
- Code structure settled in `docs/spec.md` 3.2 and `docs/plan.md`. The backend is an installable `accountable` package (shared infrastructure at the top, the CRM in `accountable/crm/`, so later modules sit beside it), and frontend features own their pages, query hooks and logic. Things deliberately left out are listed in spec 3.2.
