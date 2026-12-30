import type { Page } from "@playwright/test";

import { expect, test } from "../support/fixtures";
import { get } from "../support/api";

const LIMIT_MS = 1000;

const ROUTES = [
  { path: "/", heading: "Dashboard" },
  { path: "/organizations", heading: "Organizations" },
  { path: "/contacts", heading: "Contacts" },
  { path: "/deals", heading: "Deals" },
  { path: "/pipeline", heading: "Pipeline" },
];

/**
 * Milliseconds from the start of the navigation until the page's heading is on screen and nothing on
 * the page is still marked as loading, measured by the page's own clock.
 */
async function timeToUsable(page: Page, path: string, heading: string): Promise<number> {
  await page.goto(path);
  await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
  await expect(page.locator('[aria-busy="true"]')).toHaveCount(0);
  return page.evaluate(() => performance.now());
}

test.describe("page load", () => {
  // The development server compiles each module the first time it is asked for, so the first
  // visit after it starts is slower than every later one. One visit per page in a separate
  // browser, before the timing, warms that server; the timed visit still starts with an empty
  // browser cache.
  test.beforeAll(async ({ browser }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    for (const route of ROUTES) await page.goto(route.path, { waitUntil: "networkidle" });
    await context.close();
  });

  for (const route of ROUTES) {
    test(`N-3: ${route.heading} is usable within one second of navigating, with the sample data`, async ({ page }) => {
      const elapsed = await timeToUsable(page, route.path, route.heading);
      expect(elapsed, `${route.heading} took ${Math.round(elapsed)} ms`).toBeLessThan(LIMIT_MS);
    });
  }
});

// The other half of N-3: a drop on the pipeline shows its result within 100 ms. Both ends are read
// in the page's own clock: the key press that drops the card, and the first change to the column it
// lands in. The browser's round trip to the test runner is not counted.
test("N-3: a keyboard drop shows the destination column's new total within 100 ms", async ({ page, request }) => {
  const target = (await get<{ id: number; name: string; stage: string }[]>(request, "/deals")).find((d) => d.stage === "new")!;
  await page.goto("/pipeline");
  const name = target.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const moving = page.getByRole("article", { name: new RegExp(`^${name}, \\$`) });
  await expect(moving).toBeVisible();
  await moving.focus();
  await page.keyboard.press("Space");
  await page.keyboard.press("ArrowRight");

  await page.evaluate(() => {
    const column = document.querySelector<HTMLElement>('section[data-stage="qualified"]')!;
    const before = column.textContent;
    const w = window as unknown as { keyAt?: number; changedAt?: number };
    window.addEventListener("keydown", (event) => {
      if (event.code === "Space" && w.keyAt === undefined) w.keyAt = performance.now();
    }, { capture: true });
    new MutationObserver(() => {
      if (w.changedAt === undefined && column.textContent !== before) w.changedAt = performance.now();
    }).observe(column, { subtree: true, childList: true, characterData: true });
  });

  await page.keyboard.press("Space");
  await expect.poll(() => page.evaluate(() => {
    const w = window as unknown as { keyAt?: number; changedAt?: number };
    return w.changedAt !== undefined && w.keyAt !== undefined ? w.changedAt - w.keyAt : null;
  })).not.toBeNull();
  const delta = await page.evaluate(() => {
    const w = window as unknown as { keyAt?: number; changedAt?: number };
    return (w.changedAt ?? 0) - (w.keyAt ?? 0);
  });
  expect(delta, `the drop took ${Math.round(delta)} ms to show`).toBeLessThan(100);
});
