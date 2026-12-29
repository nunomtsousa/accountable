# Accountable MVP: build plan

Status: agreed. Phase 0 (the spec and stack fixes) is done; no application code has been written yet. Sources: `docs/intent.md` (what and why), `docs/spec.md` (requirements and design; IDs such as R-3 or P-4 refer to it) and `docs/TECH_STACK.md` (the stack). The chosen design is `docs/mockups/mockup-d-combined.html`.

Sizes are relative: S is a short session, M a long one, L several.

## 1. Files that change

The repo has no application code, so almost everything is new. Paths follow spec 3.2.

### Existing files

| File | Change | Phase |
|---|---|---|
| `docs/spec.md` | Fix the sample-data counts in 3.8, add `fixtures/` to 3.2 and the launch notes to 3.9, and record any decision that changes on the way. | 0, then as needed |
| `docs/STATUS.md` | How to run the app, what's done, known limits, the success-criteria checklist, and the checklist for the requirements proved by hand (D-8, N-1, N-5, N-6). Updated at the end of every phase (`AGENTS.md` asks for this). | every phase |
| `.gitignore` | Probably none. `*.db*`, `node_modules/`, `.venv/` and `test-results/` are already ignored. Confirm after the first run that `data/` and Playwright output stay out of git. | 1 |

Left alone on purpose: `README.md` (the course's guide), `AGENTS.md`, `docs/intent.md`, `docs/TECH_STACK.md` (unless a library in spec 3.6 is swapped), and `docs/mockups/`. Nothing in the mockups is imported at run time. Fonts come from npm (Fontsource), and the mockup `tokens.css` and chart code are copied as a starting point.

### New: repo root

| File | Purpose |
|---|---|
| `package.json`, `package-lock.json` | Scripts `dev`, `test`, `seed`, `api-types`, `check:requirements` and the pieces of `test`. `frontend/` is a workspace. Dev dependencies: `concurrently`, `@playwright/test`, `@axe-core/playwright`, `openapi-typescript`. |
| `pyproject.toml`, `uv.lock`, `.python-version` | FastAPI, uvicorn, SQLAlchemy, Pydantic; pytest and httpx for tests, and the pytest `req` marker. uv's build backend installs `backend/accountable` as the `accountable` package. `.python-version` pins 3.15, the version installed on this machine. |
| `scripts/check-requirements.mjs` | Checks that every requirement ID in the spec has a phase and a proof in the coverage table (Proof, below) and that its tests carry the ID. Node only, no dependencies. |
| `fixtures/move-cases.json` | Worked examples of moving a card, read by both pytest and Vitest so the two implementations can't drift apart (spec 3.1). |

### New: backend (`backend/`)

The `accountable` package: shared infrastructure at the top, the CRM in `crm/` (spec 3.2).

| File | Purpose |
|---|---|
| `accountable/config.py`, `accountable/clock.py` | Environment settings, with the database path resolved from the repo root rather than the working directory; today and now, fixed by `ACCOUNTABLE_TODAY`. |
| `accountable/db.py` | The engine, the shared metadata, the foreign-key hook, and create-if-new. No tables. |
| `accountable/main.py` | App factory. Mounts the routers (the test router only when `ACCOUNTABLE_ENV=test`), and on start creates and seeds a database that is new. |
| `accountable/seed.py` | The `python -m accountable.seed [--empty]` command. |
| `accountable/openapi.py` | Writes the OpenAPI document to `frontend/src/api/openapi.json`, for the type generator. |
| `accountable/testing.py` | `POST /api/test/reset`. |
| `accountable/crm/tables.py` | The five tables and their CHECK constraints. |
| `accountable/crm/rules.py` | Pure functions: stages and default probabilities, expected revenue, late, follow-up state, "reaches a stage". |
| `accountable/crm/schemas.py` | Request and response models. |
| `accountable/crm/sample_data.py` | The sample data, generated from today. |
| `accountable/crm/services/{organizations,contacts,deals,activities,dashboard}.py` | The behaviour, as SQLAlchemy Core expressions, each function taking a connection. `deals.py` holds stage change and move; `activities.py` holds the timelines. |
| `accountable/crm/routers/{meta,organizations,contacts,deals,activities,dashboard}.py` | The endpoints in spec 3.4: validate, call a service, return. |
| `tests/conftest.py` and `tests/test_*.py` | See Proof. |

### New: frontend (`frontend/`)

Each feature owns its pages, query hooks and logic; `components/` and `lib/` know nothing about deals or contacts (spec 3.2).

| File | Purpose |
|---|---|
| `package.json`, `index.html`, `vite.config.ts`, `tsconfig*.json` | Vite, React 19, Tailwind 4, the `/api` proxy (ports from environment variables), the `@/` import alias, Vitest. |
| `src/styles/{tokens.css,fonts.css,index.css}` | Brand tokens from spec 3.7 and local fonts. |
| `src/app/{router,providers,Shell,Sidebar}.tsx` | Routes, query client, the 232 px sidebar and 72 px rail. |
| `src/api/{client.ts,openapi.json,schema.d.ts}` | Fetch wrapper with error mapping (including the server-unreachable message), and the generated, checked-in API types (`npm run api-types` rebuilds them). |
| `src/lib/{format,search}.ts` | Money, date and probability formatting; text search across a record's fields. |
| `src/components/ui/*` | Button, Input, Select, Textarea, Dialog, Tooltip, Toast, Chip. |
| `src/components/*.tsx` | `DataTable`, `RecordDialog`, `ConfirmDelete`, `EntityPicker`, `Money`, `PageHeader`, `EmptyState`, `ErrorState`. |
| `src/features/{organizations,contacts,deals}/` | List page, detail page, form and query hooks for each. `deals/` also owns the stage order and colours (`stages.ts`), `StageChip` and `LateBadge`; `contacts/` owns `StatusChip`. |
| `src/features/activities/` | `Timeline`, `ActivityItem`, `ActivityForm`, query hooks. |
| `src/features/pipeline/` | `PipelinePage`, `Board`, `Column`, `DealCard`, `DropSlot`, `ShareBar`, `ProbabilityBar`, `move.ts` (the pure move function and totals), `useMoveDeal`. |
| `src/features/dashboard/` | `DashboardPage`, `StageHero`, `RangeControl`, `ChartPanel`, `RevenueChart`, `DealsWonChart`, `Funnel`, `FollowUps`, `RecentActivity`, `dashboardData.ts` (chart data shaping), query hook. |
| `src/**/*.test.ts(x)` | See Proof. |

### New: end-to-end (`e2e/`)

| File | Purpose |
|---|---|
| `playwright.config.ts` | Installed Chrome, one worker (the specs share a database), its own ports, a fixed date and time zone, reduced motion. |
| `support/server.ts` | Global setup and teardown. Starts the API on a temporary database with `ACCOUNTABLE_ENV=test`, and Vite. Keeps a handle on the API so a spec can restart it. |
| `support/fixtures.ts` | Resets to sample data before each spec, and fails any test on a console error, a page error, or a request to anything other than the app's own server. |
| `support/api.ts` | Creates and reads records through the API, so specs don't set up data by clicking. |
| `specs/*.spec.ts` | See Proof. |

## 2. Order of work

Each phase ends with `npm test` green, `npm run check:requirements -- --phase N` passing, `docs/STATUS.md` updated and one commit (`Build: <phase>`). A phase is not done until its "Done when" line is true. Tests are written with the code, and for the rules and the funnel before it.

After phase 1, the backend (phases 2 and 3) and the design system (phase 4) don't depend on each other, so they can run in parallel. Phase 5 needs both.

### Phase 0: settle the spec (S) — done

1. Spec 3.8 fixed. Its old counts (5/5/5/4/7/4) couldn't give a win in each of the last 6 months plus some older. It now uses the mockup's split: 4 New, 4 Qualified, 4 Proposal, 3 Negotiation, 11 Won (8 in the last 6 months, 3 older) and 4 Lost, 30 in all.
2. `fixtures/` added to spec 3.2, and the launch notes to 3.9.
3. Three additions accepted and written into the spec:
   - The deal dialog also sets the close date to today when Won or Lost is picked, as it does for the probability. Without it, a late deal moved to Won in the dialog would keep its old late date (see Risks).
   - The frontend's API types are generated from FastAPI's OpenAPI document with `openapi-typescript`, so the two sides can't drift.
   - `@axe-core/playwright` gives an automated accessibility scan of every screen.
4. Python 3.15 replaces 3.12 in `docs/TECH_STACK.md`. It is the version installed on this machine, so uv doesn't need to download one. A throwaway project confirmed that FastAPI, uvicorn with its extras, SQLAlchemy 2.1, Pydantic, httpx and pytest all install and import on 3.15.3 from published wheels.

### Phase 1: foundation (M)

1. Root `package.json` with `frontend/` as a workspace, `.python-version` 3.15, `pyproject.toml`; run `npm install` and `uv sync`. Both need the internet once, to download packages.
2. A throwaway spike page that proves `@hello-pangea/dnd`, Recharts and a Radix dialog work under React 19 with StrictMode on Node 26. Delete it afterwards. If one library fails, choose a replacement now, before anything is built on it.
3. Backend skeleton: config, clock, the five tables with constraints, the foreign-key hook, create-if-new, `GET /api/health`. The backend installs as the `accountable` package (uv's build backend with `module-root = "backend"`, already tried on Python 3.15), so `uvicorn accountable.main:app`, `python -m accountable.seed` and pytest work from any folder, with no shell-specific syntax.
4. Frontend scaffold: Vite proxy, Tailwind with tokens copied from the mockup, Fontsource fonts, router, and a shell with five placeholder pages. The `api-types` script (`accountable/openapi.py`, then `openapi-typescript`) is set up with the `/api/health` endpoint, so it is in place before there is much to generate.
5. Test harness: a Vitest setup, pytest `conftest.py` (temporary database, fixed clock, test client), the Playwright support files, and the `npm test` chain (Vitest, then pytest, then Playwright, stopping on the first failure). One smoke test in each suite, plus `guard.spec.ts` and `test_isolation.py`.
6. The requirement check: `scripts/check-requirements.mjs`, the pytest `req` marker, and the check's structure rules in `npm test`. Do the manual checks for N-1 and N-6 and tick them in `docs/STATUS.md`.

Done when `npm run dev` opens the shell in Chrome, `npm test` passes, deliberately breaking a test in each suite makes `npm test` fail, and `npm run check:requirements -- --phase 1` passes.

### Phase 2: sample data (M)

1. Seed builder: 10 organizations, 25 contacts, 30 deals, about 60 activities, generated from today with a fixed random seed, in one transaction. It writes stage events that agree with each deal's stage, and stage-change activities for the deals that moved.
2. `python -m accountable.seed` and `--empty`, wired to `npm run seed`. On start, a new database is seeded and an existing one never is, even if empty. `POST /api/test/reset` uses the same code.

Done when `npm run seed` twice gives the same data, `--empty` leaves every table empty, the seed runs while the API holds the file open, and the pytest seed tests pass.

### Phase 3: rules and API (L)

Build in this order, each step with its pytest tests.

1. `crm/rules.py` and `GET /api/meta`: R-1, R-2, R-5, R-6 and R-9 as pure functions with boundary tests.
2. Organizations, contacts and deals: list, create, read, update and delete, validation (422) and 404s, and the `/impact` counts. The database enforces the delete rules (R-10).
3. Stage change on create and update (R-3, R-4), then `POST /api/deals/{id}/move` with gap-free positions (R-11), using `fixtures/move-cases.json`.
4. Activities and the contact and deal timelines (A-1 to A-4, C-5), including the rule that an activity needs at least one link.
5. `GET /api/dashboard` (D-1 to D-9, R-7 to R-9): kpis, open pipeline by stage, monthly zero-filled, funnel with win rate, follow-ups, recent activity.

Done when pytest covers every rule R-1 to R-11, FastAPI's `/docs` page lists every endpoint in spec 3.4, and a move on the sample data works from `curl`. `npm run api-types` has been run, so the checked-in types match. Any endpoint shape that changed is updated in spec 3.4.

### Phase 4: design system and shell (M)

1. Tokens and fonts; the shell with active state, the 72 px rail below 1600 px wide and its toggle (remembered); `PageHeader`.
2. The `ui/` components, `Money`, the chips, `LateBadge`, `EmptyState`, `ErrorState`, toasts.
3. `DataTable` (search, click-to-sort with `aria-sort`, stage order, counts, empty and no-results states), `RecordDialog`, `ConfirmDelete` and `EntityPicker`.
4. API hooks on the generated types.

Done when every route shows in the shell, the component and contrast tests pass, and the shell matches mockup D at 1600 px.

### Phase 5: tables and detail pages (L)

One vertical slice at a time, each with its e2e spec. Organizations go first because they are the simplest and set the pattern.

1. Organizations: table, add, edit, delete with the counts.
2. Contacts: table with the status filter, and the form.
3. Deals: table with the late styling and stage sort order, and the form where picking a stage fills in the probability (and, for Won and Lost, today as the close date).
4. Detail pages for all three, with linked records, "No organization" and "No main contact", the activity form, the timeline, follow-ups and stage-change entries.

Done when the four e2e specs pass, and each page has been looked at in Chrome at 1440 px with the console open.

### Phase 6: pipeline (M)

1. The board with six columns that scroll on their own, headline figures, share bars, probability bars, late tint, and the drop slot.
2. The pure move function and totals; optimistic update with rollback and a message; moves sent one at a time so a late reply can't overwrite a newer drop.
3. Keyboard moves and announcements; Add deal in a column.

Done when the pipeline e2e spec passes five runs in a row, and the board matches mockup D's pipeline at 1600 px and fits at 1440 px with the rail.

### Phase 7: dashboard (L)

1. `StageHero` with the stage bar, and `RangeControl` (3, 6 or 12, remembered).
2. Revenue line and deals-won bars, each with a text summary; the funnel with the Lost note and the win rate.
3. Follow-ups (mark done, with the fade) and recent activity.
4. Chart animation off under reduced motion.

Done when the dashboard e2e spec passes and the screen matches mockup D at 1600 px. The funnel panel's blank space above the win rate (seen in the mockup) is closed or accepted.

### Phase 8: polish and proof (M)

1. Empty states on every screen after `npm run seed -- --empty`; error states with the API stopped.
2. Accessibility pass: keyboard only through every screen, focus visible, dialogs, names on icon buttons.
3. Layout at 1280, 1440 and 1920 px.
4. The full `npm test` three times in a row, then the manual pass in Proof.
5. Fix what the pass finds, then update `docs/STATUS.md` with how to run, what's done, the known limits (columns that keep growing, no migrations, development-server mode) and the nine success criteria ticked or not.
6. Tick D-8 and N-5 in the manual checklist, and switch `npm test` to the full requirement check, so a requirement can't quietly lose its test later.

Done when `npm run check:requirements` passes for all 65 requirement IDs, the manual pass has no open items, and the MVP could be demoed without apologizing for anything (criterion 9).

## 3. Risks

| Risk | What we do | Phase |
|---|---|---|
| **Python 3.15 is very new.** A package could lack a wheel for it and need a compiler, or SQLAlchemy 2.1 could differ from what examples assume. | The backend packages were installed and imported on 3.15.3 in a throwaway project, so the risk is low today. `uv sync` in phase 1 is the real check, and `uv.lock` fixes the versions. Another machine needs 3.15 too (uv can download it), and STATUS.md says so. | 1 |
| **The libraries are new together.** Node 26, React 19, Tailwind 4, Recharts and `@hello-pangea/dnd` may not all work cleanly (spec concern 10). | The throwaway spike in phase 1, before anything depends on them. Versions are fixed by the lock files. | 1 |
| **One command on Mac, Linux and Windows.** Only macOS can be tested here. Shell syntax such as `FOO=1 cmd`, `&&` chains with quoting, or process cleanup under reload can break on Windows. | Scripts use `concurrently` and `uv run` on the installed package, with settings read from the app's own config, not set in the shell. No bash-isms. STATUS.md says only macOS was tested. A CI run on Linux and Windows would be the real proof, and is out of scope for now. | 1, 8 |
| **Drag and drop is the hardest thing to test and to build.** Mouse tests with `@hello-pangea/dnd` need stepped moves and can flake. Nested scrolling lanes complicate auto-scroll. | Keyboard moves carry the main e2e tests. One mouse test uses stepped moves, and the spec is run five times before the phase closes. We use the library's lanes and don't build our own. | 6 |
| **Two quick drops race.** A late reply from the first move could overwrite the second drop. | Moves are sent one at a time, and each reply replaces the cache only if no newer move is waiting. An e2e test delays the move request and drops twice. | 6 |
| **The move logic exists twice** (browser for instant feedback, server for truth). | The same cases in `fixtures/move-cases.json` run in both pytest and Vitest. The server's reply always wins. | 3, 6 |
| **Editing a deal can skip the stage rules.** A form that always sends every field would send the old probability (and old close date) along with a new stage. The server would read them as chosen and keep them. | The form sends only changed fields. Picking a stage fills in the new probability, and for Won or Lost the close date (today), so what is shown is what is saved. pytest covers an update that sends only the stage and one that sends the stage and a probability; Vitest and e2e cover the form. | 3, 5 |
| **The funnel is the most intricate query** (R-9: lost deals count for what they reached; deleting a stage-change entry must not change it). | pytest compares the SQL result against a plain-Python calculation of the same data, including lost deals, deals created at Qualified, and deleted stage-change entries. | 3 |
| **Dates and time zones.** "Today" is the local date, not UTC. Months end, years roll over, and a browser's zone can differ from UTC. | One clock module. Tests at yesterday, today and tomorrow, at month and year ends, and with a 12-month range from January. Playwright runs in a fixed non-UTC zone and a fixed date, and expected figures are computed from API data, not typed in. | 3, 7 |
| **Seeding while the app runs.** Dropping tables under an open SQLite connection can fail with "database is locked". | The reset runs in one transaction with a timeout, and a test holds a connection open while it resets. | 2 |
| **Sample data that doesn't add up.** The spec's counts contradict its own rules (see phase 0). | Fix the spec first. Seed tests assert every count and the zero-month and late-deal cases, and the funnel test checks the stage events agree with each deal's stage. | 0, 2 |
| **Brand contrast.** Pure brand colours fail 4.5:1 as text on white. | Text uses the darker shades in spec 3.7. A Vitest test computes the contrast of each pair from `tokens.css`. Chart marks carry printed values. The axe scan finds the rest. | 4, 8 |
| **Charts in tests.** Recharts draws nothing in jsdom, and animation makes screenshots unstable. | Unit-test the data shaping only, and let e2e check that the SVG renders and its text summary is right. Playwright runs with reduced motion, and charts skip animation then. | 7 |
| **"Visually stunning" is subjective, and the mockup is static HTML.** | Side-by-side screenshots against mockup D at the end of phases 4, 6 and 7, and the manual pass. | 4, 6, 7, 8 |
| **The coverage table drifts, or a tag sits on a weak test.** The spec will change after the MVP, and a tag only shows that a test exists. | The check fails on an ID added to or removed from the spec without a matching row, and on a tag for an ID the spec doesn't have. At the end of each phase, read its tagged tests next to the requirement text. The manual pass has the last word. | every phase |
| **E2E suite slows down.** One worker, one database. | Specs set up data through the API, not by clicking, and reset to the sample data between specs. | 1, 5 |

## 4. Proof

`npm test` runs Vitest, then pytest, then Playwright, and fails if any of them fails. Everything uses a database of its own. The requirement IDs refer to `docs/spec.md`; spec section 4 maps each success criterion to them.

### How coverage is checked

Every requirement ID in the spec has one row in the coverage table at the end of this section, with the phase that must deliver it and the tests or manual checks that prove it.

1. **Tests carry their IDs.** A Vitest or Playwright test starts its title with the IDs it proves, for example `test("P-3: a card dropped higher in its column stays there after a reload", …)`. A pytest test uses a marker, `@pytest.mark.req("R-3")`. One test can prove several IDs.
2. **A script checks the links.** `npm run check:requirements` reads the IDs from the spec's requirement tables and from the coverage table. It fails when:
   - an ID in the spec has no row, or a row names an ID the spec doesn't have;
   - a row has no phase or no proof;
   - a test is tagged with an ID the spec doesn't have;
   - with `--phase N`, an ID due by phase N has a listed test file that is missing or has no test tagged with that ID, or a manual check that isn't ticked in `docs/STATUS.md`.

   `npm test` runs the first three checks every time. Each phase's "Done when" adds `--phase N`. From phase 8, `npm test` runs the full check.
3. **Manual checks are written down.** The four IDs that need a person (D-8, N-1, N-5, N-6) are a checklist in `docs/STATUS.md`, each ticked with the date.

A test file exists by the earliest phase that lists it, and grows in later phases.

### Backend unit tests (pytest, `backend/tests/`)

A temporary database file and a fixed clock, so results don't depend on the day.

| File | Proves |
|---|---|
| `test_rules.py` | Default probabilities. Expected revenue is summed then rounded once. Late: yesterday, today and tomorrow; never for closed deals or deals with no date. Follow-up state at the same three boundaries, and done is never overdue. "Reaches" for Won, Lost, and a deal created at Qualified. |
| `test_db.py` | Foreign keys are on. Deleting an organization leaves its contacts and deals with none; deleting a contact deletes its activities and clears main contact; deleting a deal deletes its activities and stage events. CHECKs reject a bad stage, status or type, probability 101, negative value, and an activity with no contact and no deal. |
| `test_organizations.py`, `test_contacts.py` | Create, read, update, delete; counts in lists; required name; default status lead; 422 and 404 shapes; `/impact` counts equal what delete then does. |
| `test_deals.py` | CRUD and validation (value whole and 0 or more, probability 0 to 100); each deal carries `is_late` and `days_late`; impact counts. |
| `test_stage_change.py` | A new stage sets its default probability unless the same save sets one; a probability set by hand stays while the stage doesn't change; Won or Lost sets the close date to today unless one is sent; the deal goes to the top of its column; a stage event and a "Moved from Proposal to Negotiation" note are written; a deal created at a stage follows R-4 and adds no timeline entry. |
| `test_move.py` | The cases in `fixtures/move-cases.json`: up and down in a column, to another column at the start, middle and end, index out of range, and dropping where it already is (no event). Positions have no gaps in both columns. The reply holds exactly the changed deals. A failed move changes nothing. |
| `test_activities.py` | At least one link is required, also on edit. Logging from a deal links only the deal. Removing the follow-up date clears done. Mark done and reopen. Stage-change entries can be edited and deleted, and deleting one doesn't change the funnel. |
| `test_timeline.py` | Deal timeline newest first with stage changes. Contact timeline includes activities on deals where they are main contact, labelled with the deal; a deal's activity leaves it when the main contact changes. |
| `test_dashboard.py` | Every kpi for 3, 6 and 12 months; months with nothing show zero, oldest first, current month included; a deal closed on a month's last day counts in that month; open-by-stage adds up to the open total; funnel against a plain-Python calculation; shares; win rate with no closed deals; follow-ups grouped; recent activity limited to 10, newest first; figures change after a deal is won or a follow-up is added. |
| `test_seed.py` | Every count in spec 3.8; values mostly $10,000 to $100,000; a win in each of the last 6 months and some 7 to 11 months back; 3 late deals; the follow-up mix; unlinked records; the same output for the same day; `--empty` leaves nothing; stage events agree with stages; resetting while another connection is open. |
| `test_openapi.py` | The checked-in `openapi.json` equals the app's current OpenAPI document, and the failure says to run `npm run api-types`. |
| `test_isolation.py` | The test settings never point at `data/accountable.db`: pytest's setup and the e2e setup both refuse to start against it. |
| `test_app.py` | A new database is created and seeded on first start; a second start keeps every change; an existing empty database is not reseeded; the test reset exists only when `ACCOUNTABLE_ENV=test`; `ACCOUNTABLE_TODAY` is honoured. |

### Frontend unit tests (Vitest and Testing Library, `frontend/src/`)

| File | Proves |
|---|---|
| `lib/format.test.ts` | `$25,000 USD`, zero and large amounts; `Dec 29, 2026`; `2:30 pm`; `50%`; relative times; "Late by 1 day" and "Late by 11 days". |
| `features/pipeline/move.test.ts` | The shared move cases; the stage's default probability on a column change; column and board totals, with Won and Lost left out of the open figures; each open column's share of the open pipeline. |
| `lib/search.test.ts` | Each table's search matches exactly the fields in O-2, C-3 and DL-3 (a contact is found by phone or by organization, for example), ignores case, and doesn't match other fields. |
| `features/deals/stages.test.ts` | Pipeline order is used for sorting; every stage has its colour and chip colours. |
| `features/dashboard/dashboardData.test.ts` | Monthly series, funnel bands and the stage bar shares (which sum to 100%). |
| `styles/contrast.test.ts` | Each text and background pair in spec 3.7 is at least 4.5:1, including the late card tint. |
| `components/DataTable.test.tsx` | Search filters as you type; clicking a heading sorts and reverses; `aria-sort`; stage sort uses pipeline order; row count; empty state and no-results state differ. |
| `components/ConfirmDelete.test.tsx` | The text and counts for organization, contact and deal, singular and plural; focus starts on Cancel. |
| `components/forms.test.tsx` | Required fields and Enter to save; picking a stage fills the probability (and, for Won and Lost, today as the close date) and the person can change it; only changed fields are sent; a 422 maps to the right fields; contact status defaults to lead. |
| `features/activities/Timeline.test.tsx` | Newest first; follow-up states; Mark done, Edit and Delete on every entry including stage changes; "No organization" and "No main contact" labels; deal and contact names link to their pages. |
| `features/pipeline/DealCard.test.tsx` | Value first; the name, linking to the deal; organization and main contact, or "No organization" and "No main contact"; the probability bar with percentage and close date; the late line; the won check. |
| `api/client.test.ts` | A network failure becomes "Can't reach the Accountable server…"; HTTP errors keep their reason. |

### End-to-end tests (Playwright, `e2e/specs/`)

Real Chrome, a temporary database, a fixed date and time zone, reduced motion. The sample data is reset before each spec. Every spec fails on a console error or a request to anything but the app's own server, which also proves the fonts are local. Data that isn't the point of a spec is created through the API.

| Spec | Proves | Criteria |
|---|---|---|
| `guard.spec.ts` | The guard itself works: a test that logs a console error, or requests an outside address, is reported as failing (Playwright's expected-failure mode). | 8 |
| `navigation.spec.ts` | The app opens on the dashboard; the navigation lists the five sections; every section and record has its own URL, which survives a reload and works with the back button; record names in tables, timelines and cards open the record. | 1, 3 |
| `start.spec.ts` | The app starts and lands on the dashboard; each of the five sections shows sample data; no external requests; an axe scan of every screen. | 1, 7 |
| `organizations.spec.ts` | Add, search, sort, edit, delete; the dialog names the contacts and deals that stay; afterwards they show "No organization"; the changes survive a reload. The organization's page lists its contacts and deals, and its Add contact and Add deal start with it filled in. | 2, 3 |
| `contacts.spec.ts` | Add a lead; the status filter buttons with their counts, alone and with the search box; the contact's page shows the organization or "No organization", the deals where they are main contact, and the timeline; deleting removes their activities and leaves their deals with "No main contact". | 2, 3 |
| `deals.spec.ts` | Add, search (by name, organization, main contact and stage), sort by stage in pipeline order, edit; picking another stage changes the probability shown and saved; a late deal stands out; delete. | 2, 3, 4 |
| `pipeline.spec.ts` | Column heads and headline figures equal the API's deals, and each open column's share bar matches its share. By keyboard: a card moves to another column, so its stage and probability change, the column and board totals change at once, and the deals list shows both after a reload; a card moves up within a column and stays there after a reload. One mouse drag with stepped moves. Add a deal in a column: it starts at that stage, at the top. Late card styling. A failed move (request blocked) returns the card with a message. Two quick drops end in the right order. The move is announced to screen readers. While a card is lifted, a dashed slot shows where it will land. At 1440 px with the rail, the board fits the window and each column scrolls on its own. | 4 |
| `activities.spec.ts` | Log an activity on a deal and see it in its timeline and the main contact's; edit and delete one; a follow-up appears on the dashboard; mark it done from the dashboard, a timeline, and the edit dialog; a stage change adds an entry to the timeline and recent activity, which can be edited and deleted. | 5 |
| `dashboard.spec.ts` | The hero figures, funnel and monthly series match the API's deals for the range; the 3, 6 and 12 choices change both charts and are remembered after a reload; winning a deal raises revenue won, deals won and the funnel; a new follow-up shows at once; the charts and their text summaries render. | 6, 7 |
| `persistence.spec.ts` | A change survives restarting the API process. `npm run seed` restores the sample data. `npm run seed -- --empty` leaves every section empty, each saying what to do next. | 2 |
| `accessibility.spec.ts` | Keyboard only: reach and use row actions, dialogs trap focus and give it back, focus is visible, icon buttons have names, a card moves with the keyboard. | N-4 |
| `layout.spec.ts` | At 1280, 1440, 1600 and 1920 px: no sideways scrolling of the page; the rail below 1600 px; the pipeline fits at 1440 px with the rail; the screenshots are saved for the manual pass. | N-5, P-8 |
| `performance.spec.ts` | With the sample data, each page is usable within one second of navigating, and a keyboard drop updates the column totals within 100 ms, measured in the page. | 9 |
| `errors.spec.ts` | With the API stopped, each screen says what failed and offers Try again, and a failed save keeps its dialog open with the reason. | G-7 |

### Manual pass, before "done"

Passing tests is necessary but not enough (criterion 8). In Chrome, with the console open, a person does the following, and every item is recorded in `docs/STATUS.md`:

- Starts the app from a clean checkout with the one documented command, once with the network off, and lands on the dashboard (N-1).
- Uses every section and every action in the intent once: add, search, sort, edit and delete on each table; the status filter; moving cards by mouse and keyboard; logging, editing, and finishing activities; the 3, 6 and 12 month choices; both reset commands.
- Looks at every screen at 1280, 1440 and 1920 px (N-5), and compares the dashboard and pipeline with mockup D (D-8).
- Checks the dashboard's figures against the deals table by hand for one range.
- Tabs through each screen without a mouse.
- Reads the console and the network tab for errors and for requests to other addresses.
- Asks the demo question: is there a rough screen, a broken action or a number that doesn't add up?

### Requirement coverage

One row per requirement ID in `docs/spec.md`. "Phase" is the phase by whose end the proof must pass. "Proof" lists the test files whose tests carry the ID, and "manual" where a person signs it off in `docs/STATUS.md`. `scripts/check-requirements.mjs` reads this table, so keep its shape.

| ID | Requirement | Phase | Proof |
|---|---|---|---|
| G-1 | Navigation, URLs, refresh and back | 5 | `navigation.spec.ts` |
| G-2 | Table search, sort, add, edit, delete and count | 5 | `DataTable.test.tsx`, `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts` |
| G-3 | Add and edit dialogs, saved changes persist | 5 | `forms.test.tsx`, `organizations.spec.ts`, `persistence.spec.ts` |
| G-4 | Delete asks first, with counts | 5 | `ConfirmDelete.test.tsx`, `organizations.spec.ts`, `contacts.spec.ts`, `deals.spec.ts` |
| G-5 | Record names link to their pages | 5 | `Timeline.test.tsx`, `navigation.spec.ts` |
| G-6 | Money, date, time and probability formats | 4 | `format.test.ts` |
| G-7 | Failed load and failed save | 8 | `client.test.ts`, `errors.spec.ts` |
| G-8 | Empty and no-results states | 8 | `DataTable.test.tsx`, `persistence.spec.ts` |
| G-9 | Clean console, no outside requests | 1 | `guard.spec.ts` |
| D-1 | Range control: 3, 6 or 12 months, remembered | 7 | `test_dashboard.py`, `dashboard.spec.ts` |
| D-2 | Hero figures | 7 | `test_dashboard.py`, `dashboard.spec.ts` |
| D-3 | Revenue line and deals-won bars | 7 | `test_dashboard.py`, `dashboardData.test.ts`, `dashboard.spec.ts` |
| D-4 | Funnel, lost note and win rate | 7 | `test_dashboard.py`, `dashboardData.test.ts`, `dashboard.spec.ts` |
| D-5 | Follow-ups panel | 7 | `test_dashboard.py`, `activities.spec.ts` |
| D-6 | Recent activity | 7 | `test_dashboard.py`, `activities.spec.ts` |
| D-7 | Figures react to changes | 7 | `test_dashboard.py`, `dashboard.spec.ts` |
| D-8 | The charts are there, and it is the most polished screen | 8 | `dashboard.spec.ts`, manual |
| D-9 | Hero stage bar | 7 | `test_dashboard.py`, `dashboardData.test.ts`, `dashboard.spec.ts` |
| O-1 | Organization fields, columns, default sort | 5 | `test_organizations.py`, `organizations.spec.ts` |
| O-2 | Organization search fields | 5 | `search.test.ts`, `organizations.spec.ts` |
| O-3 | Organization page, with prefilled Add contact and Add deal | 5 | `organizations.spec.ts` |
| O-4 | Deleting an organization | 5 | `test_db.py`, `test_organizations.py`, `organizations.spec.ts` |
| C-1 | Contact fields, columns, default sort | 5 | `test_contacts.py`, `forms.test.tsx`, `contacts.spec.ts` |
| C-2 | Status filter with counts | 5 | `contacts.spec.ts` |
| C-3 | Contact search fields | 5 | `search.test.ts`, `contacts.spec.ts` |
| C-4 | Contact page | 5 | `contacts.spec.ts` |
| C-5 | Contact timeline includes their deals' activities | 5 | `test_timeline.py`, `activities.spec.ts` |
| C-6 | Deleting a contact | 5 | `test_db.py`, `test_contacts.py`, `contacts.spec.ts` |
| DL-1 | Deal fields and validation | 5 | `test_deals.py`, `forms.test.tsx`, `deals.spec.ts` |
| DL-2 | Deal columns, stage sort order | 5 | `stages.test.ts`, `DataTable.test.tsx`, `deals.spec.ts` |
| DL-3 | Deal search fields | 5 | `search.test.ts`, `deals.spec.ts` |
| DL-4 | Late deals stand out in the table and on cards | 6 | `test_deals.py`, `format.test.ts`, `DealCard.test.tsx`, `deals.spec.ts`, `pipeline.spec.ts` |
| DL-5 | Deal page and timeline | 5 | `test_timeline.py`, `deals.spec.ts` |
| DL-6 | Deleting a deal | 5 | `test_db.py`, `test_deals.py`, `deals.spec.ts` |
| P-1 | Column heads and share bars | 6 | `move.test.ts`, `pipeline.spec.ts` |
| P-2 | Board headline figures | 6 | `move.test.ts`, `pipeline.spec.ts` |
| P-3 | Drag changes stage and place, and it stays | 6 | `test_move.py`, `move.test.ts`, `pipeline.spec.ts` |
| P-4 | Totals update at once; rollback on failure | 6 | `move.test.ts`, `pipeline.spec.ts` |
| P-5 | Add deal in a column | 6 | `pipeline.spec.ts` |
| P-6 | Card content | 6 | `DealCard.test.tsx` |
| P-7 | Keyboard moves, announced | 6 | `pipeline.spec.ts`, `accessibility.spec.ts` |
| P-8 | Board fits the window, columns scroll on their own | 6 | `pipeline.spec.ts`, `layout.spec.ts` |
| P-9 | Drop slot while dragging | 6 | `pipeline.spec.ts` |
| A-1 | Log an activity from a contact or deal | 5 | `test_activities.py`, `activities.spec.ts` |
| A-2 | Activity links, at least one | 5 | `test_activities.py`, `forms.test.tsx` |
| A-3 | Mark a follow-up done and reopen it | 5 | `test_activities.py`, `Timeline.test.tsx`, `activities.spec.ts` |
| A-4 | Edit and delete any activity | 5 | `test_activities.py`, `activities.spec.ts` |
| A-5 | Timeline entry content | 5 | `Timeline.test.tsx` |
| R-1 | Default probability by stage | 3 | `test_rules.py` |
| R-2 | Expected revenue, rounded once | 3 | `test_rules.py` |
| R-3 | What a stage change does | 3 | `test_stage_change.py` |
| R-4 | Creating a deal at a stage | 3 | `test_stage_change.py` |
| R-5 | When a deal is late | 3 | `test_rules.py` |
| R-6 | Follow-up state | 3 | `test_rules.py` |
| R-7 | The open pipeline | 3 | `test_dashboard.py` |
| R-8 | Won in the month of the close date | 3 | `test_dashboard.py` |
| R-9 | Reaching a stage | 3 | `test_rules.py`, `test_dashboard.py` |
| R-10 | Delete rules enforced by the database | 3 | `test_db.py` |
| R-11 | Gap-free positions | 3 | `test_move.py` |
| N-1 | One command, any OS, no internet | 1 | manual |
| N-2 | First start seeds; later starts keep changes; seed resets | 2 | `test_app.py`, `test_seed.py` |
| N-3 | Pages within one second, drops within 100 ms | 7 | `performance.spec.ts` |
| N-4 | Basic accessibility and contrast | 8 | `contrast.test.ts`, `DataTable.test.tsx`, `accessibility.spec.ts`, `start.spec.ts` |
| N-5 | Latest Chrome, 1280 px and wider | 8 | `layout.spec.ts`, manual |
| N-6 | `npm test` runs every suite on its own database | 1 | `test_isolation.py`, manual |
