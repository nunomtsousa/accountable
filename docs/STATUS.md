The project has not yet started.

Setup done so far:

- Brand guidelines moved from `docs/BRAND.md` into the `brand` project skill at `.agents/skills/brand/SKILL.md`. Use it for any UI work.
- `frontend-design` project skill added at `.agents/skills/frontend-design/SKILL.md`. Use it for aesthetic direction, typography, and visual design choices when building or reshaping UI, alongside the `brand` skill.
- `docs/intent.md` refined after an interview: users, deletion rules, default stage probabilities, activity linking, dashboard range, sample data size, browser and accessibility constraints, and the "demo without apologizing" bar.
- `docs/spec.md` written: requirements and design for the MVP, with concerns listed at the top. The five that needed a decision are accepted. `docs/intent.md` and `docs/TECH_STACK.md` now include `npm run seed -- --empty` to start with an empty database.
- Design chosen: dashboard from mockup A with mockup C's hero, pipeline from mockup C (`docs/mockups/mockup-d-combined.html`). `docs/spec.md` updated to match. Mockups A to C stay in `docs/mockups/` for comparison.
- `docs/plan.md` written: the files that change, the order of work in nine phases (0 to 8), the risks, and the proof (unit tests, end-to-end tests and the manual pass). Phase 0 is done: the sample-data counts in `docs/spec.md` 3.8 are fixed, the deal dialog also fills in the close date for Won and Lost, and `openapi-typescript` and `@axe-core/playwright` are added. The backend now uses Python 3.15 (the version installed here) instead of 3.12 in `docs/TECH_STACK.md`. No application code yet.
- `docs/plan.md` now has a requirement coverage table: every one of the 65 IDs in `docs/spec.md` has a phase and a proof (tests, or a manual check for D-8, N-1, N-5 and N-6). Tests will carry their IDs, and a planned `npm run check:requirements` will check the links. Tests were added to the plan for the IDs that had none (navigation, search fields, card content, drop slot, speed, test isolation, the console guard).
- Code structure settled in `docs/spec.md` 3.2 and `docs/plan.md`. The backend is an installable `accountable` package (shared infrastructure at the top, the CRM in `accountable/crm/`, so later modules sit beside it), and frontend features own their pages, query hooks and logic. Things deliberately left out are listed in spec 3.2.
