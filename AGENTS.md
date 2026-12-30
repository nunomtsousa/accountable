# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Tests

- `npm test` runs all the tests: the requirement check, then Vitest (`frontend/src`), pytest (`backend/tests`) and Playwright (`e2e/specs`). It stops at the first failing suite and exits non-zero. Keep it green, and run it before calling a piece of work done.
- One suite: `npm run test:web`, `npm run test:api` or `npm run test:e2e`. Playwright starts its own servers on its own ports and database, so nothing else needs to be running.
- Start each test's title with the spec IDs it proves (`test("P-3: ...")`, or `@pytest.mark.req("P-3")` in pytest). `npm run check:requirements` is the full sign-off check and also needs the manual checks ticked in `docs/STATUS.md`.
- Don't commit `.only`; both runners reject it.
