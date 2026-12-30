# Accountable MVP: requirements and design

Status: reviewed. Concerns 1 to 5 were accepted as written. The dashboard and pipeline design was chosen (see Design decision). The sample-data counts, the close-date fill and two extra libraries were settled while planning (`docs/plan.md`, phase 0). Sources: `docs/intent.md` (what and why), `docs/TECH_STACK.md` (the stack) and the `brand` skill (look and tone). Where this spec adds something the intent doesn't say, it is listed under Concerns.

## Concerns

Read these first. Items 1 to 5 were raised for a decision and accepted as written. Items 6 to 15 are resolved in this spec, so change them only if you disagree.

### Accepted

1. **There is no way to start with real data.** The intent calls this a real business, but the only reset command restores the sample data, and deleting about 125 sample records by hand is not realistic. The spec proposes one addition: `npm run seed -- --empty` resets to a completely empty database (every screen has an empty state). Accepted. `docs/intent.md` and `docs/TECH_STACK.md` now include it.
2. **The brand colours don't cover everything the interface needs.**
   - Six stages, five brand colours. The brand lists Sea Green, Marigold, Coral, Cerulean and Raspberry in that order. Raspberry is the alert colour (late, overdue, delete), so it can't also mean a stage. The spec colours the four open stages in brand order (New Sea Green, Qualified Marigold, Proposal Coral, Negotiation Cerulean), Won Midnight, and Lost a muted blue-grey. Stage is always shown with its name too, never by colour alone.
   - White text on Cerulean is 3.96:1 and on Raspberry 3.62:1. Both are under the 4.5:1 that normal-size text needs. The spec keeps the pure brand shades for chart marks, dots and large text, and uses a slightly darker shade (`#0B6E8F`, `#C41F4A`, both 5.77:1) for solid buttons and badges with white text.
   - The brand says to darken Sea Green and Marigold for text on light backgrounds but doesn't give the shades. The spec defines them (see 3.7). Sea Green, Marigold and Coral are only 1.9:1, 1.6:1 and 2.4:1 against white, so chart marks are thick and always carry a printed value.
3. **"Money is always shown with its currency."** The spec reads this literally: `$25,000 USD` everywhere a dollar amount appears, in whole dollars. Chart axes use `$20k` with "USD" in the chart's subtitle. Accepted for the MVP. A lighter format can come later.
4. **How a deal's close date is set.** The intent has one field for "expected or actual close date" but doesn't say what happens at Won or Lost. The spec sets the close date to today when a deal moves to Won or Lost, unless the same edit sets a date. The dashboard's month-by-month won figures depend on this. Moving a deal back to an open stage keeps its date, so it may show as late until you change it.
5. **The funnel needs stage history that the timeline can't provide.** The funnel shows how much value *reaches* each stage, including deals later lost. But stage-change entries in a timeline can be edited and deleted (your rule), so they can't be the source. The spec adds an internal `deal_stage_events` table that only the system writes. The timeline entries are separate, ordinary activities created at the same moment.

### Resolved in this spec

6. **"One command" assumes the tools are installed.** Node, uv and a one-time `npm install` come first; then `npm run dev` is the single start command. It runs the development servers (Vite and FastAPI with reload), because `TECH_STACK.md` defines no production build. This is fine for one user locally. `docs/STATUS.md` must say it plainly.
7. **Fonts must work offline.** The brand names Google Fonts, but the constraints say no internet connection is needed to use the app. Fonts are installed from npm (Fontsource) and served locally. An end-to-end test fails if the app asks for any non-local address.
8. **One line of raw SQL.** SQLite ignores foreign keys unless `PRAGMA foreign_keys=ON` runs on each connection. That is one statement in a SQLAlchemy connect hook, the documented way to do it, and it lets the database enforce the delete rules instead of duplicating them in code. Everything else is SQLAlchemy Core expressions. A test proves the rules are enforced.
9. **No database migrations in the MVP.** Tables are created when the database is new. Once real data is in it, the first schema change will need Alembic (or a hand-written step) so it isn't lost. Do this before the first change after the MVP, not now.
10. **The stack needs additions the tech stack file doesn't name.** Tailwind CSS 4 and Radix UI primitives for styling and accessible dialogs, TanStack Query, React Router, React Hook Form with Zod, Recharts, TanStack Table, `@hello-pangea/dnd`, Testing Library, `concurrently` for the dev command, `openapi-typescript` (the frontend's API types are generated from FastAPI's OpenAPI document, so the two sides can't drift) and `@axe-core/playwright` (an automated accessibility scan in the end-to-end tests). All are mainstream. The drag, chart and table libraries were checked for React 19 support; confirm the rest at install. Section 3.6 lists them.
11. **Six columns don't fit a laptop with a full sidebar.** The sidebar collapses to an icon rail below 1600 px wide. The open columns have a 208 px minimum and Won and Lost 176 px, so the board needs 1,264 px. That fits at 1600 px with the full sidebar and at 1440 px with the icon rail. Narrower than that, the board scrolls sideways, and dragging auto-scrolls. (Corrected: the earlier note said 1440 px with the full sidebar, which is too narrow.)
12. **Won and Lost columns will keep growing.** The MVP has no archive. Each column scrolls on its own, so the board stays usable, and the limit is noted for a later version.
13. **Deal values are whole dollars.** No cents. Expected revenue is summed before rounding, so totals stay right.
14. **How I read three vague points in the intent.** (a) A stage-change entry is an ordinary note-type activity flagged `source = stage_change`, so it can be edited and deleted like any other. (b) "Mark done from the activity itself" means a Done checkbox in the activity's edit dialog. (c) Logging an activity from a deal links it to the deal only, not to its main contact, so deleting that contact later doesn't delete the deal's history. It still shows in the contact's timeline through the deal.
15. **Two words overlap.** A contact's *status* (lead, qualified, customer) and a deal's *stage* (New, Qualified, …) both have "Qualified". Labels always say "Status" or "Stage", and the two use different chip styles.

---

## Design decision

Chosen in the mockup review. The reference is `docs/mockups/mockup-d-combined.html`. Mockups A, B and C stay in the same folder for comparison.

- **Dashboard** uses mockup A's layout: white navigation panel, revenue and deals charts side by side, funnel and follow-ups side by side, recent activity in two columns. It takes mockup C's hero: one Midnight panel with the open pipeline, expected revenue, revenue won and deals won, and a stage bar. The hero is the only Midnight panel in the app. It is a panel, not dark mode.
- **Pipeline** is mockup C in full.
- **Funnel** adds a win rate (won deals as a share of all closed deals), taken from mockup B.
- **Late cards** are tinted Raspberry. Their secondary text is `#44606B`, because the brand's muted ink `#4F6B76` measures 4.49:1 on that tint, just under 4.5:1.

## 1. Scope

The MVP is the single-user sales CRM described in `docs/intent.md`: Dashboard, Organizations, Contacts, Deals and Pipeline, plus activities and follow-ups, running locally on one computer in the latest Chrome at 1280 px wide or more. Out of scope are as the intent lists them: sign-in and accounts, dark mode, phone layouts, AI, integrations, other currencies, extra reports, tags and custom fields, editable stages, and import or export.

Words used below: an **open** deal is in New, Qualified, Proposal or Negotiation. A **closed** deal is Won or Lost. **Today** is the date on the computer running the app.

## 2. Requirements

### 2.1 Whole app

| ID | Requirement |
|---|---|
| G-1 | A left navigation lists Dashboard, Organizations, Contacts, Deals and Pipeline. The app opens on the Dashboard. Each section and each record has its own URL, so refresh and the back button work. |
| G-2 | Organizations, Contacts and Deals each show a table with: a search box that filters instantly as you type, headings that sort when clicked (click again to reverse), an Add button, Edit and Delete on every row, and a count of the rows shown. |
| G-3 | Add and Edit open in a dialog. Required fields are marked, errors appear next to the field, and Enter saves. A saved change shows at once and is still there after a refresh and a restart. |
| G-4 | Delete always asks first. The dialog says exactly what will happen to the linked records, with counts, and the focus starts on Cancel. After deleting, the screen updates and a short message confirms. |
| G-5 | Record names in tables, timelines and cards link to that record's page. |
| G-6 | Money is shown as `$25,000 USD`. Dates read `Dec 29, 2026`, times `2:30 pm`. Probabilities read `50%`. |
| G-7 | A failed load shows what failed and a Try again button. A failed save keeps the dialog open with the reason. No screen is ever blank without an explanation. |
| G-8 | Every list and panel has an empty state that says what to do next, and a "no results" state for a search with no matches. |
| G-9 | No errors in the browser console during normal use, and no requests to anything other than the app's own server. |

### 2.2 Dashboard

| ID | Requirement |
|---|---|
| D-1 | A range control offers 3, 6 or 12 months, starting at 6. The choice is remembered. It sets the month span for the won figures and charts (the current month plus the months before it). |
| D-2 | A hero panel with four figures: the open pipeline value (with the number of open deals and how many are late), its expected revenue, the revenue won in the range, and the deals won in the range. |
| D-3 | A line chart of revenue won by month and a bar chart of deals won by month. Months with nothing won show zero. |
| D-4 | A sales funnel of value that reached each stage: New, Qualified, Proposal, Negotiation, Won. It counts every deal ever created, not only the range. It shows each step's value, deal count and share of the step before, the total value of lost deals as a note, and a win rate (won deals as a share of all closed deals). |
| D-5 | A follow-ups panel lists every follow-up not yet done, grouped as Overdue, Today and Upcoming, soonest first. Each can be marked done from here. |
| D-6 | A recent activity panel lists the 10 latest activities (including stage changes), newest first. |
| D-7 | All figures come from the stored data and change as soon as a deal moves, a deal is won, or a follow-up is added or marked done. |
| D-8 | At least a line chart, a bar chart and a visual of the pipeline appear, and the screen is the most polished one in the app. |
| D-9 | The hero's stage bar splits the open pipeline into New, Qualified, Proposal and Negotiation, in the four stage colours. Each stage's value and deal count sit below its name. It is the pipeline visual the dashboard needs. |

### 2.3 Organizations

| ID | Requirement |
|---|---|
| O-1 | Fields: name (required), website, industry, notes. Table columns: name, industry, website, contacts (count), deals (count). Default sort: name. |
| O-2 | The search box matches name, industry, website and notes. |
| O-3 | An organization's page shows its details, a table of its contacts and a table of its deals, with Add contact and Add deal buttons that start with this organization filled in. |
| O-4 | Deleting an organization keeps its contacts and deals, which then show "No organization". The dialog states both counts. |

### 2.4 Contacts

| ID | Requirement |
|---|---|
| C-1 | Fields: name (required), email, phone, job title, organization (optional), status (lead, qualified or customer; default lead). Table columns: name, organization, job title, email, phone, status. Default sort: name. |
| C-2 | Filter buttons above the table: All, Lead, Qualified, Customer, each with its count. The filter works together with the search box. A lead is simply a contact with the lead status. |
| C-3 | The search box matches name, email, phone, job title, organization and status. |
| C-4 | A contact's page shows its details, its organization (or "No organization"), the deals where they are the main contact, and a timeline. |
| C-5 | The timeline holds the activities logged on the contact plus those logged on deals where they are the main contact, newest first. Activities from a deal are labelled with that deal. |
| C-6 | Deleting a contact deletes their activities. Deals where they are the main contact are kept and show "No main contact". The dialog states both counts. |

### 2.5 Deals

| ID | Requirement |
|---|---|
| DL-1 | Fields: name (required), organization (optional), main contact (optional), stage (default New), value (whole US dollars, 0 or more), probability (0 to 100), close date (optional while open). |
| DL-2 | Table columns: name, organization, main contact, stage, value, probability, close date. Default sort: stage in pipeline order, then soonest close date. Sorting by stage uses pipeline order, not the alphabet. |
| DL-3 | The search box matches name, organization, main contact and stage. |
| DL-4 | An open deal whose close date is before today is late. It stands out in the table and on its pipeline card with a "Late" badge, the number of days, and a warning colour. |
| DL-5 | A deal's page shows its details (stage, value, probability, expected revenue, close date, organization, main contact) and its timeline: the activities logged on the deal, newest first, including its stage changes. |
| DL-6 | Deleting a deal deletes its activities, including stage changes. The dialog states the count. |

### 2.6 Pipeline

| ID | Requirement |
|---|---|
| P-1 | One column per stage, all six, in order. Each column header shows the stage name, the number of deals, their total value and their expected revenue. Each open column also shows a bar of its share of the open pipeline value. |
| P-2 | Headline figures beside the page title show the total value and expected revenue of open deals, the number of open deals, and how many are late. |
| P-3 | Dragging a card to another column changes the deal's stage, as in rule R-3. Dragging within a column changes its place. A card can be dropped between any two cards, and it stays there after a refresh and a restart. |
| P-4 | The column and board figures update the instant a card is dropped, before the server replies. If the save fails, the card returns and a message explains. |
| P-5 | Each column has an Add deal button. The dialog opens with that column's stage chosen. The new card appears at the top of the column. |
| P-6 | A card shows its value, the deal name, organization and main contact, a bar showing its probability with the probability and close date beneath, and a late line when it applies. Clicking the name opens the deal's page. |
| P-7 | Cards can be moved with the keyboard (the drag library's lift, arrow and drop keys), and the move is announced to screen readers. |
| P-8 | The board fits the window. Each column scrolls on its own, so the header figures and column titles stay in place. Won and Lost are narrower than the open columns. |
| P-9 | While a card is dragged over a column, a dashed slot shows where it will land. |

### 2.7 Activities and follow-ups

| ID | Requirement |
|---|---|
| A-1 | From a contact's page or a deal's page you can log an activity: type (note, call or email), description, when it happened (default now), and an optional follow-up date. |
| A-2 | An activity belongs to a contact, a deal or both, and always to at least one. Logged from a contact it belongs to that contact; from a deal, to that deal. The form can add the other link (a deal on a contact's page, a contact on a deal's page), and the edit dialog can change either link as long as one remains. |
| A-3 | A follow-up is open until marked done. It can be marked done (and reopened) from the dashboard, a timeline or the activity's edit dialog. Removing the follow-up date also clears done. |
| A-4 | Activities can be edited and deleted from any timeline. Stage-change entries are included. |
| A-5 | A timeline entry shows an icon for its type, the description, when it happened, any follow-up with its state (overdue, today, upcoming, done), and Edit, Delete and Mark done actions. |

### 2.8 Rules

| ID | Rule |
|---|---|
| R-1 | Default probability by stage: New 10%, Qualified 25%, Proposal 50%, Negotiation 75%, Won 100%, Lost 0%. |
| R-2 | Expected revenue of a deal is its value times its probability. A group's expected revenue is the sum of those, rounded once at the end. |
| R-3 | **When a deal's stage changes** (by drag, by editing the deal, or by the API): its probability becomes the new stage's default unless the same save sets one; its close date becomes today if the new stage is Won or Lost, unless the same save sets one; it goes to the top of the new column unless a drag chose a place; a stage event is recorded; and a note-type activity such as "Moved from Proposal to Negotiation" is added to its timeline. A probability set by hand otherwise stays until the stage changes. |
| R-4 | A deal created directly at a stage takes that stage's default probability unless one is given, records its first stage event, and goes to the top of the column. A deal created at Won or Lost with no close date gets today. Creating a deal adds no timeline entry. |
| R-5 | A deal is late when it is open, has a close date, and that date is before today. |
| R-6 | A follow-up is overdue when it isn't done and its date is before today, due today when it isn't done and its date is today, and upcoming when it isn't done and its date is after today. |
| R-7 | The open pipeline is every deal in New, Qualified, Proposal or Negotiation. |
| R-8 | A deal counts as won in the month of its close date. |
| R-9 | A deal *reaches* a stage if it is now, or ever was, at that stage or any later one. A won deal has reached every step. A lost deal has reached the furthest open stage it was in before it was lost. A deal created at Qualified has reached New too. |
| R-10 | Deleting an organization sets the organization to none on its contacts and deals. Deleting a contact deletes the activities linked to it and sets the main contact to none on its deals. Deleting a deal deletes the activities linked to it and its stage events. The database itself enforces this. |
| R-11 | Positions within a column are always 0, 1, 2 and so on with no gaps, and are saved. |

### 2.9 Non-functional

| ID | Requirement |
|---|---|
| N-1 | `npm run dev` starts the API and the web app together and works on Mac, Linux and Windows. The app needs no internet connection to run. |
| N-2 | The first start with no database creates it and fills it with the sample data. Later starts keep every change. `npm run seed` resets to the sample data. |
| N-3 | With the sample data, every page is usable within one second, and a drop on the pipeline shows its result within 100 ms. |
| N-4 | Basic accessibility: everything works from the keyboard, focus is always visible, icon buttons have names, dialogs trap focus, tables announce their sort order, charts have a text summary, and meaning never rests on colour alone. Normal text has at least 4.5:1 contrast. Motion respects reduced-motion settings. |
| N-5 | Works in the latest Chrome. Layout is designed for 1280 px and wider. |
| N-6 | `npm test` runs frontend, backend and end-to-end tests against a separate database and fails if any fail. |

## 3. Design

### 3.1 Architecture

```
Chrome  ──►  Vite dev server :5173  ──/api proxy──►  FastAPI :8000  ──►  SQLite file
React 19      (serves the app)                        (rules, JSON)        data/accountable.db
```

- The frontend holds no business data of its own. It reads and writes through the JSON API under `/api`. The only browser storage is interface settings (sidebar state, dashboard range).
- All rules in section 2.8 live in the backend. The frontend repeats only the pure part of a drag (moving a card in a list and applying the stage's default probability) so the board responds at once. Tests on both sides use the same worked examples, so the two can't drift apart.
- The frontend asks `/api/meta` once for the stages, default probabilities, statuses and activity types, so those values have one source.
- "Today" comes from the backend's clock, which tests can fix. The API returns `is_late`, `days_late` and each follow-up's state, so the browser never decides by itself.

### 3.2 Repository layout

```
package.json              npm scripts; frontend is a workspace
pyproject.toml, uv.lock,  Python 3.15 project at the root. It installs backend/accountable
.python-version           as the `accountable` package (uv build backend, module-root = backend)
backend/accountable/      shared: main.py (app factory), config.py, clock.py, db.py (engine,
                          metadata, foreign-key hook, create-if-new), seed.py (the seed command),
                          openapi.py, testing.py (test-only reset)
backend/accountable/crm/  the CRM: tables.py, rules.py, schemas.py, sample_data.py,
                          routers/, services/ (organizations, contacts, deals, activities, dashboard)
backend/tests/            pytest
frontend/src/             app/ (router, providers, shell), api/ (fetch client, generated types),
                          components/ui/ (brand primitives), components/ (shared pieces),
                          lib/ (helpers), styles/ (tokens.css, fonts),
                          features/{dashboard,organizations,contacts,deals,pipeline,activities}/
e2e/                      Playwright Test, config and specs
fixtures/                 move-cases.json: worked examples read by both the backend and frontend tests
scripts/                  check-requirements.mjs
data/                     accountable.db (created at first start, already ignored by git)
```

How the code is divided, so the CRM can grow into the Business OS without a reshuffle:

- **Backend.** Shared infrastructure sits at the top of `accountable`, and everything about customers and sales sits in `accountable/crm/`. A later module (invoicing, for example) becomes a sibling of `crm/`, with its own tables on the same metadata and its routers mounted in `main.py`. Routers are thin: they validate, call a service and return. Services hold the rules and take a database connection as an argument, so the seed and the tests use them without HTTP. When sign-in arrives, the current user reaches services the same way, through a FastAPI dependency.
- **Frontend.** Each feature owns its pages, forms, query hooks and the logic only it needs. The feature that owns a concept also owns the pieces other features reuse for it: `features/deals` has the stage order and colours and `StageChip`, `features/contacts` has `StatusChip`, and `features/activities` has `Timeline`. `components/ui/`, `components/` and `lib/` know nothing about deals or contacts. Imports use the `@/` alias for `src/`. The fetch client in `api/` is the one place a sign-in token will be added.
- **Left out on purpose.** Repository or unit-of-work classes, a dependency-injection container, a module registry, a package shared by the frontend and backend, and a monorepo tool. Alembic arrives with the first schema change after the MVP (concern 9), in `backend/migrations/`.

### 3.3 Data model

SQLAlchemy Core `Table` objects in `crm/tables.py`, on the shared metadata in `db.py`. Integer primary keys. Every table has `created_at` and `updated_at` (UTC). Text columns for stage, status and type are limited by CHECK constraints. Apart from the foreign-key hook, nothing here is SQLite-specific, which keeps the later move to Postgres small.

| Table | Columns | Constraints |
|---|---|---|
| `organizations` | id, name, website, industry, notes | name not null |
| `contacts` | id, name, email, phone, job_title, organization_id, status | organization_id → organizations **ON DELETE SET NULL**; status in (lead, qualified, customer), default lead |
| `deals` | id, name, organization_id, main_contact_id, stage, value, probability, close_date, position | both FKs **ON DELETE SET NULL**; stage in the six; value integer ≥ 0; probability 0 to 100; index on (stage, position) |
| `activities` | id, type, description, occurred_at, contact_id, deal_id, follow_up_date, follow_up_done, source | contact_id → contacts and deal_id → deals, both **ON DELETE CASCADE**; CHECK contact_id or deal_id is not null; type in (note, call, email); source in (user, stage_change) |
| `deal_stage_events` | id, deal_id, from_stage, to_stage, changed_at | deal_id → deals **ON DELETE CASCADE**; from_stage is null for the first event |

Dates are ISO 8601. `occurred_at` and `changed_at` are stored in UTC, sent with a `Z`, and shown in the browser's local time. `close_date` and `follow_up_date` are plain dates with no time zone.

### 3.4 API

JSON under `/api`. Partial updates use PATCH: only the fields sent change, and null clears an optional field. Bad input returns 422 with FastAPI's standard error list, which the forms map to fields (`loc` without its leading `"body"`). That includes a link to a record that doesn't exist and the rules the schema alone can't check, for example `{"detail": [{"loc": ["body", "organization_id"], "msg": "Organization not found", "type": "value_error"}]}`. Unknown ids in the path return 404 with `{"detail": "Deal 9 not found"}`. Creating returns 201 and deleting 204. The response models in `backend/accountable/crm/schemas.py` are the contract, and the frontend's types are generated from them.

| Method and path | Purpose |
|---|---|
| `GET /api/health`, `GET /api/meta` | Liveness. Stages (key, label, default probability, open or closed), statuses, activity types, today's date. |
| `GET/POST /api/organizations`, `GET/PATCH/DELETE /api/organizations/{id}` | List (with contact and deal counts), create, read (with its contacts and deals), update, delete. |
| `GET /api/organizations/{id}/impact` | Counts shown in the delete dialog: contacts and deals that will be unlinked. |
| `GET/POST /api/contacts`, `GET/PATCH/DELETE /api/contacts/{id}`, `/impact`, `/timeline` | Same pattern. Read returns the organization and the deals where they are main contact. Impact: activities deleted, deals unlinked. Timeline follows C-5. |
| `GET/POST /api/deals`, `GET/PATCH/DELETE /api/deals/{id}`, `/impact`, `/timeline` | Same pattern. Each deal carries its organization and main contact (id and name), `expected_revenue`, `position`, `is_late`, `days_late`. The list is in pipeline order, top of each column first. A won or lost deal always has a close date, so clearing it is a 422. Impact: activities deleted, stage changes included. |
| `POST /api/deals/{id}/move` | Body `{stage, index}`. `index` is the card's place in the target column with the card itself taken out, and one past the end is clamped to the end. Applies R-3 and R-11 in one transaction and returns every deal whose stage or position changed: an empty list, with no stage event or timeline entry, when the card is dropped where it already is. `fixtures/move-cases.json` has worked examples. |
| `POST /api/activities`, `PATCH/DELETE /api/activities/{id}` | Create, update (including follow-up done) and delete. Each carries its contact and deal as id and name, the follow-up state, and `follow_up_days` (days from today, negative when passed). An edit that would leave no link, or a follow-up marked done with no date, is a 422; removing the follow-up date also clears done. |
| `GET /api/dashboard?months=3\|6\|12` | `months` defaults to 6; any other value is a 422. `kpis` (open value and count, late count, expected revenue, revenue won and deals won in the range), `open_by_stage` (value and count for each open stage, all four always present), `monthly` (month as `YYYY-MM`, deals won, revenue won; oldest first, the current month last), `funnel` (`steps` with stage, value, deal count and share of the step before, which is null for New and after a step worth nothing; the win rate, null until a deal has closed; won and lost counts) plus `lost` (count and value), `follow_ups` (`overdue`, `today`, `upcoming`, soonest first) and `recent_activity` (the 10 latest). Computed with SQL aggregates. |

Test-only: `POST /api/test/reset` restores the sample data. It exists only when `ACCOUNTABLE_ENV=test`.

### 3.5 How the key behaviours work

- **Move a card.** Inside one transaction: load the target column without the card, insert the card at the clamped index, renumber positions in the target (and the source when different), and, if the stage changed, run the stage-change rule R-3. Return the affected deals.
- **Edit a deal's stage in the dialog.** As soon as the stage is picked, the form fills in the new stage's probability and, for Won or Lost, today as the close date, and the person may change either. It sends only the fields that changed, so an untouched probability or date is never mistaken for one the person chose. The API treats a missing probability or close date on a stage change as "use the default", so a call without them still behaves.
- **Funnel.** For each deal, take its furthest open stage from `deal_stage_events` and its current stage (Won counts as the last step for a deal that is won now; Lost is ignored, so a lost deal counts for what it reached before). A deal's value is added to every step up to that stage. Step share is the step's value over the previous step's value.
- **Monthly won.** Group Won deals by the year and month of `close_date`, fill in empty months, and return them oldest first.
- **Seed.** Dates are generated from today, with a fixed random seed, so the same day gives the same data and the late and overdue items always exist. The seed command drops and recreates the tables through SQLAlchemy, so it works while the file is open.

### 3.6 Frontend

**Libraries.** React 19 and TypeScript on Vite. Tailwind CSS 4 with the brand tokens in `tokens.css`. Radix UI primitives (dialog, popover, dropdown menu, tooltip, radio group) with cmdk for searchable pickers. TanStack Query for server data, TanStack Table for sorting and filtering, React Router, React Hook Form with Zod, Recharts for the line, bar and funnel charts, `@hello-pangea/dnd` for the board (keyboard and screen-reader support built in), `lucide-react` icons, `date-fns`, `sonner` toasts, Fontsource for the three fonts. API types come from FastAPI's OpenAPI document through `openapi-typescript`; the generated file is checked in and rebuilt by an npm script, and a backend test fails if it is out of date. Tests: Vitest, Testing Library, Playwright Test with `@axe-core/playwright`.

**Routes.** `/` dashboard, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`.

**Data flow.** Each list is one query, and tables search and sort in the browser (the data is a few hundred rows at most). After any save or delete, every query except `meta` is refreshed, which is simple and always correct at this size. The pipeline works from the cached deals list. On drop it updates that cache first, then calls `move`, then replaces the cache with the reply, and rolls back with a message on failure. Column and board totals are computed from the cache, so they change instantly.

**Shared pieces.** In `components/`, with no knowledge of the domain: `DataTable` (search, sort, empty and no-results states), `RecordDialog` (form shell), `ConfirmDelete`, `EntityPicker` (a searchable select with a None choice, used for organizations, contacts and deals), `Money`, `PageHeader`, `EmptyState` and `ErrorState`. Owned by a feature and imported from it: the stage order and colours, `StageChip` and `LateBadge` (deals); `StatusChip` (contacts); `Timeline` and `ActivityForm` (activities); `StageHero` (the dashboard hero: headline figures and stage bar) and `ChartPanel` (dashboard); `DealCard`, `ShareBar`, `ProbabilityBar` and `DropSlot` (pipeline).

### 3.7 Visual design

Brand guidelines come first, and the `frontend-design` skill only fills gaps. The idea for this product: a calm, light, business-like workspace where the numbers are the most characteristic thing. Money and counts are set large in JetBrains Mono, and the four stage colours run through the whole app (board, chips, funnel, pipeline bar), so a person learns them once.

**Colour tokens.**

| Role | Value | Notes |
|---|---|---|
| Page | `#F0F4F5` | white panels and cards sit on it, rounded, with no outline |
| Ink | Midnight `#073B4C` | all primary text; 12.1:1 on white |
| Muted ink | `#4F6B76` | secondary text; 5.7:1 on white, 5.1:1 on the page |
| Primary | Sea Green `#06D6A0`, Midnight text | main buttons, active navigation; 6.4:1 |
| Secondary | Marigold `#FFC145`, Midnight text | second chart series; 7.5:1 |
| Tertiary | Coral `#F78C6B`, Midnight text | third series; 5.1:1 |
| Information | Cerulean `#118AB2` | chart marks and dots. Solid fill with white text uses `#0B6E8F` (5.8:1). Focus ring `#0B6E8F`. |
| Alert | Raspberry `#EF476F` | late, overdue, errors. Solid fill with white text uses `#C41F4A` (5.8:1). |
| Text shades for light backgrounds | green `#046C55`, marigold `#7A5000`, coral `#A23E1B`, cerulean `#0B6E8F`, raspberry `#B81D45` | each at least 5.3:1 on white and on the page |
| Sea Mist `#CDD8DB` | text on the Midnight hero and on tooltips | the brand's ink on dark |
| Late card tint `#FCDDE5` | the whole card, with secondary text in `#44606B` | `#4F6B76` gives 4.49:1 on this tint, so the darker shade is used (5.3:1) |

**Stage and status colours.** Dot or fill, then chip text and chip background.

| | Fill | Chip text | Chip background |
|---|---|---|---|
| New | `#06D6A0` | `#046C55` | `#D3F7EC` |
| Qualified | `#FFC145` | `#7A5000` | `#FFF0CF` |
| Proposal | `#F78C6B` | `#A23E1B` | `#FDE3DA` |
| Negotiation | `#118AB2` | `#0B6E8F` | `#D6EEF6` |
| Won | `#073B4C` | `#073B4C` | `#DCE5E8` |
| Lost | `#8CA3AB` | `#4F6B76` | `#E6ECEE` |

Contact status chips are rectangular-cornered tags, not pills, to keep them apart from stage chips: Lead on Cerulean tint, Qualified on Marigold tint, Customer on Sea Green tint.

**Type.** Instrument Sans for headings and body, JetBrains Mono for money, percentages, counts and ids with tabular figures, Instrument Serif only for the one tagline in the sidebar. Scale in px: 12 captions, 13 table headings and notes, 14 body and table text, 16 inputs and emphasis, 20 panel titles, 28 page titles, 36 headline figures. Sentence case everywhere, no all-caps labels. Body line height 1.5, titles 1.2 with slightly tight spacing.

**Shape and surface.** 4 px spacing grid, 24 px page margins and panel padding. Radii differ by role: panels 16, cards 12, controls 10, chips pill. Panels have no outline, no one-sided borders and no line under the page header. Thin row dividers inside tables are fine. Shadow is only for things that float: the card being dragged, menus and dialogs, tinted with Midnight. No gradient fills.

**Controls.** Primary button: Sea Green, Midnight text, 600 weight, 40 px high. Secondary: light blue-grey fill, Midnight text. Delete confirmation button: Raspberry `#C41F4A` with white text. Row actions are icon buttons that are always visible (pencil, bin) with tooltips and names. Inputs have a light fill, a hairline border and a 2 px focus ring. Date fields are Chrome's own. The value field shows `$` and `USD` around the number.

**Shell.** Left navigation in a white rounded panel (232 px; 72 px icon rail below 1600 px wide, with a toggle). Icons: layout dashboard, building, users, handshake, kanban. Active item: Sea Green fill. Wordmark "Accountable" with a small Sea Green square mark, and the tagline "Customers, deals and follow-ups in one place." in Instrument Serif.

```
+--------------+  Dashboard                             [3 mo] [6 mo] [12 mo]
| Accountable  |  +------------------------------------------------------------+
| tagline      |  | Open pipeline        Expected    Revenue won    Deals won  |
|              |  | $724,500 USD         $354,750    $438,500       8          |
| > Dashboard  |  | 15 open, 3 late                                            |
|   Orgs       |  | [=========== stage bar =================================]  |
|   Contacts   |  | New $67,000   Qualified $168,000   Proposal ...  Negot ... |
|   Deals      |  +------------------------------------------------------------+
|   Pipeline   |  +----------------------------+ +-----------------------------+
|              |  | Revenue won (line)         | | Deals won (bars)            |
|              |  +----------------------------+ +-----------------------------+
|              |  +----------------------------+ +-----------------------------+
|              |  | Sales funnel, win rate     | | Follow-ups by status        |
|              |  +----------------------------+ +-----------------------------+
|              |  +------------------------------------------------------------+
|              |  | Recent activity, two columns                               |
+--------------+  +------------------------------------------------------------+
```

**Hero.** One Midnight panel. The open pipeline is the largest figure, with its open deal count and late count beneath it. Expected revenue, revenue won and deals won sit to its right, and the labels name the range. Beneath, a stage bar splits the open pipeline into the four open stages in their colours, with each stage's value and deal count below its name.

**Charts.** Two white panels. Charts are 300 px tall with horizontal grid lines only, and axis text is 12 px in mono for numbers. The revenue line is Sea Green, 3 px, with round markers, the latest month emphasised, and a Midnight tooltip in Sea Mist text. Deals won are Marigold bars with rounded tops and the count above each. Chart subtitles name the currency, and each chart has a text summary for screen readers.

**Funnel.** A centred stack of five tapered bands in the stage colours (Won in Midnight). Stage name and deal count sit on the left, value on the right, with the share of the previous step beneath. A line below notes lost deals and the win rate: won as a share of all closed deals.

**Follow-ups.** Grouped as Overdue (Raspberry), Today and Upcoming, soonest first. Each row has a round Mark done button, the follow-up text, its deal and contact, and its due date. Overdue rows show the days in Raspberry with a clock. Marking one done removes it with a short fade.

**Recent activity.** The latest ten, in two columns. Each entry has a type icon, a title, a snippet, its deal link and a relative time. Stage changes use the arrow icon.

**Tables.**

```
+----------------------------------------------------------------------+
| [ Search deals ]                                         [+ Add deal] |
| Name ^        Organization    Stage          Value          Close date |
| Annual plan   Harbor & Pine   o Proposal     $48,000 USD    Jan 12   e d |
| Fleet refit   Larkspur        o Negotiation  $72,000 USD    Late 9 days e d |
| 30 deals                                                              |
+----------------------------------------------------------------------+
```

Row height 52 px. Numbers are right-aligned in mono. A missing organization reads "No organization" and a missing main contact "No main contact", both in muted ink. A late close date turns Raspberry text with a clock icon and the word "Late". Contacts have the status filter buttons above the table.

**Pipeline.** Mockup C in full. The headline figures (open pipeline, expected revenue, open deals and late deals) sit beside the page title, in JetBrains Mono. Six columns, with Won and Lost narrower than the open ones.

Each column head shows the stage dot and name, the deal count, the total value in USD and the expected revenue. Each open column also has a thin bar showing its share of the open pipeline value. A full-width Add deal button sits below the head.

Cards are white with 14 px radius. Each shows its value first, then the name (two lines at most), the organization and the main contact (or "No organization" and "No main contact" in italic). A bar shows the probability in the stage colour, with the probability and close date beneath. A late card is tinted Raspberry, with secondary text in `#44606B` and a "Late by 11 days" line with a clock. A won card shows a check beside its name. A lost card's text is muted. A card being dragged shows as a dashed Sea Green slot where it will land.

The board fits the window. Each column scrolls on its own, so the headline figures and column titles stay in place.

```
Pipeline                 Open pipeline $724,500 USD  Expected $354,750 USD  Open 15  Late 3

New 4          Qualified 4     Proposal 4     Negotiation 3    Won 11         Lost 4
$67,000 USD    $168,000 USD    $263,500 USD   $226,000 USD     $562,000 USD   $173,000 USD
[bar 9%]       [bar 23%]       [bar 36%]      [bar 31%]        (no bar)       (no bar)
[+ Add deal]   [+ Add deal]    [+ Add deal]   [+ Add deal]     [+ Add deal]   [+ Add deal]
+------------+ +------------+  +------------+ +------------+   +--------+     +--------+
| $12,000    | | $29,000    |  | $72,500    | | $52,000    |   | $38,000|     | $46,000|
| name       | | name       |  | name       | | name       |   | name   |     | name   |
| bar 10%    | | bar 25%    |  | bar 50%    | | bar 75%    |   | bar 100%|    | bar 0% |
+------------+ +------------+  +------------+ +------------+   +--------+     +--------+
```

**Detail pages.** A header panel with the name, a short line of facts, and Edit and Delete. Below, two columns: on the left the timeline (or, for an organization, its contacts and deals tables); on the right the details and linked records.

```
+----------------------------------------------------------------+
| Maria Santos   [Qualified]                       [Edit] [Delete] |
| Operations manager at Harbor & Pine Logistics                    |
+----------------------------------------------------------------+
+------------------------------------+ +--------------------------+
| Log an activity                    | | Details                  |
| (Note)(Call)(Email)  Description   | | Email, phone, status     |
| Follow-up date        [Log activity]| +--------------------------+
+------------------------------------+ +--------------------------+
| Timeline                           | | Deals                    |
| Call, today 2:30 pm                | | Fleet refit  $48,000 USD |
|   Agreed to review the quote.      | +--------------------------+
|   Follow-up Jan 5, overdue  [done] [edit] [delete]
| Moved from Proposal to Negotiation (Fleet refit)
+------------------------------------+
```

**Motion.** Only responses to actions: a card lifting and settling, a dialog fading in, a follow-up row leaving when marked done, chart lines drawing once on first load. All off under reduced motion.

**Copy.** Plain business English, sentence case, no exclamation marks. Buttons name the action: "Add deal", "Save deal", "Log activity", "Delete deal". Examples:

| Where | Text |
|---|---|
| Empty deals | "No deals yet. Add your first deal." |
| Empty timeline | "Nothing logged yet. Log a call, note or email above." |
| No search matches | "No deals match “harbor”." |
| Delete organization | "Delete Harbor & Pine Logistics? Its 4 contacts and 2 deals stay, but will show “No organization”." |
| Delete contact | "Delete Maria Santos? Their 6 activities will be deleted. The 2 deals where they are the main contact stay, with no main contact." |
| Delete deal | "Delete Fleet refit? Its 5 activities, including stage changes, will be deleted." |
| Toasts | "Deal saved", "Moved to Negotiation", "Follow-up marked done" |
| Server unreachable | "Can't reach the Accountable server. Check that it is still running, then try again." |

### 3.8 Sample data

Fictional, realistic, and generated from today with a fixed seed.

- **10 organizations** across different industries (software, logistics, healthcare, construction, food and drink, education, manufacturing, professional services, retail, energy), all with websites and a few with notes.
- **25 contacts:** 9 leads, 8 qualified, 8 customers. Three have no organization.
- **30 deals:** 4 New, 4 Qualified, 4 Proposal, 3 Negotiation, 11 Won and 4 Lost. Values mostly $10,000 to $100,000 with a couple outside that. 8 deals won in the last 6 months, at least one in each, and 3 won 7 to 11 months ago, so every range has data. Open deals close over the next four months, and 3 are late. Two have no organization and three have no main contact. Lost deals reached different stages first. Stage events and stage-change timeline entries exist for the deals that moved.
- **About 60 activities** of all three types, spread over the past three months. 12 carry a follow-up: 4 overdue, 2 due today, 4 upcoming, 2 done.

### 3.9 Commands and settings

| Command | What it does |
|---|---|
| `npm run dev` | Starts the API (uvicorn with reload) and Vite together with `concurrently`. The Vite server proxies `/api`. |
| `npm test` | `vitest`, then `pytest`, then Playwright, stopping with an error if one fails. |
| `npm run seed` | Resets to the sample data. `npm run seed -- --empty` resets to an empty database (see concern 1). It works while the app is running, but refresh the browser afterwards. |

No command depends on shell-specific syntax, so all of them work the same on Mac, Linux and Windows, and the database path is resolved from the repo root rather than the folder the command runs from. Python 3.15 is pinned in `.python-version`. The backend is installed as the `accountable` package, so its commands (`uvicorn accountable.main:app`, `python -m accountable.seed`) work from any folder.

Settings by environment variable: `ACCOUNTABLE_DB` (database path, default `data/accountable.db`), `ACCOUNTABLE_TODAY` (fixed date, for tests), `ACCOUNTABLE_ENV=test` (enables the test reset), `API_PORT` and `WEB_PORT` (defaults 8000 and 5173; the end-to-end tests use other ports and a temporary database so they never touch real data or clash with a running app).

A database is "new" when the file or its tables don't exist. An existing database, even an empty one, is never reseeded.

### 3.10 Testing

- **pytest** (backend, with an in-memory or temporary SQLite file and a fixed clock): every rule R-1 to R-11, including foreign keys being enforced; move and renumber with no gaps; stage change side effects; funnel with a lost deal; monthly zero-filling; late and overdue boundaries (yesterday, today, tomorrow); contact timeline including deal activities; validation errors; the seed's counts and its late, overdue, unlinked and zero-month cases; the checked-in OpenAPI file matches the app.
- **Vitest** (frontend): money, date and probability formatting; the pure move function and totals; table search and sort including stage order; forms' validation and the stage-to-probability fill; the delete dialog's text with counts; chart data shaping; the contrast of each text and background pair in 3.7.
- **Playwright** (`e2e/`, installed Chrome, separate database, fixed date, test reset between specs): one spec per section covering add, search, sort, edit, delete and persistence across a reload and a restart; the contact status filter; the pipeline by keyboard (reliable) and by mouse with stepped moves, then a reload; add into a column; late styling; logging an activity and following it into the main contact's timeline; marking a follow-up done from the dashboard and a timeline; changing the dashboard range; the sample-data reset. Every spec fails on any console error or any request that isn't the app's own server, and an axe scan checks every screen.
- **Manual pass before "done"** (criterion 8, because passing tests is not enough): a person uses every section and action in Chrome, looks at every screen at 1280, 1440 and 1920 px wide, checks the dashboard against the data, tabs through each screen, and checks the console. Screenshots from Playwright help but don't replace this.

### 3.11 Build order

1. **Foundation.** Root `package.json`, `pyproject.toml`, backend skeleton with the tables, the foreign-key hook, the clock and config, the seed, and `dev`, `seed` and `test` working. *Done when `npm run dev` shows an empty shell on sample data and `npm test` runs.*
2. **Rules and API.** Services for organizations, contacts, deals (including move and stage change) and activities, then the dashboard queries, with their pytest tests.
3. **App shell and design system.** Fonts, tokens, navigation, buttons, inputs, chips, dialogs, `DataTable`, `Money`, empty and error states.
4. **Tables and pages.** Organizations, Contacts and Deals tables with add, edit and delete, then the three detail pages with activities, timelines and follow-ups.
5. **Pipeline.** Board, drag, keyboard, add into a column, totals, late styling.
6. **Dashboard.** Hero and stage bar, charts, funnel, follow-ups, recent activity, range control. This is last because it reads everything else.
7. **Polish and proof.** Empty and error states, accessibility pass, end-to-end suite, the manual pass, and an update to `docs/STATUS.md` (how to run, what's done).

## 4. How the success criteria are met

| Success criterion in the intent | Requirements | Main tests |
|---|---|---|
| 1. One command, lands on the dashboard with sample data | N-1, N-2, G-1 | e2e start and first screen; manual |
| 2. Add, search, sort, edit, delete, persist, reset | G-2 to G-4, O-1 to O-4, C-1, C-6, DL-1, DL-6, R-10, N-2 | pytest cascades; e2e per section and across a restart |
| 3. Status filter, linked records, "No organization" and "No main contact" | C-2, C-4, O-3, DL-5, G-5 | e2e filter; Vitest labels |
| 4. Drag changes stage and probability, order persists, totals live, add into a column, late stands out | P-1 to P-7, R-3, R-5, R-11, DL-4 | pytest move; Vitest totals; e2e keyboard and mouse |
| 5. Timelines, stage-change entries, main contact sees deal activity, follow-ups on the dashboard | A-1 to A-5, C-5, DL-5, D-5, D-6, R-3, R-6 | pytest timeline; e2e |
| 6. Dashboard matches the data, reacts, ranges work | D-1 to D-7, R-7 to R-9 | pytest aggregates; e2e before and after a change |
| 7. Sharp, modern, on brand, visually stunning dashboard | D-8, D-9, 3.7, N-4 | manual pass; screenshots |
| 8. Used end to end in a real browser, clean console | G-9, 3.10 | manual pass; console and network checks in every e2e spec |
| 9. Demoable without apologizing | all of the above | the manual pass is the gate |
