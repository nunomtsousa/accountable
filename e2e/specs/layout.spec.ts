import { expect, test } from "../support/fixtures";

// The checks for N-5 at 1280, 1440, 1600 and 1920 px are added here later. These prove P-8, the pipeline's fit.

const region = (page: import("@playwright/test").Page, name: string) => page.getByRole("region", { name, exact: true });

async function pageOverflow(page: import("@playwright/test").Page) {
  return page.evaluate(() => ({
    sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    down: document.documentElement.scrollHeight - document.documentElement.clientHeight,
    scrollY: window.scrollY,
  }));
}

test("P-8: at 1440 px with the icon rail the board fits the window and each column scrolls on its own", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/pipeline");
  await expect(region(page, "Won").getByRole("article").first()).toBeVisible();

  // The rail, not the full panel.
  await expect(page.getByText("Customers, deals and follow-ups in one place.")).toHaveCount(0);
  const overflow = await pageOverflow(page);
  expect(overflow.sideways, "the page doesn't scroll sideways").toBeLessThanOrEqual(0);
  expect(overflow.down, "the page doesn't scroll up and down").toBeLessThanOrEqual(0);

  const lanes = page.locator('[data-part="lanes"]');
  const lanesBox = (await lanes.boundingBox())!;
  expect(lanesBox.y + lanesBox.height).toBeLessThanOrEqual(900);
  expect(await lanes.evaluate((el) => el.scrollWidth - el.clientWidth), "the columns fit without sideways scrolling").toBeLessThanOrEqual(0);

  for (const name of ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]) {
    const column = region(page, name);
    await expect(column.locator('[data-part="cards"]')).toHaveCSS("overflow-y", "auto");
    const box = (await column.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(1440);
    expect(box.y + box.height).toBeLessThanOrEqual(900);
  }
  const open = (await region(page, "New").boundingBox())!.width;
  const closed = (await region(page, "Won").boundingBox())!.width;
  expect(open).toBeGreaterThanOrEqual(208);
  expect(closed).toBeGreaterThanOrEqual(176);
  expect(closed, "Won and Lost are narrower than the open columns").toBeLessThan(open);
  await testInfo.attach("pipeline-1440", { body: await page.screenshot(), contentType: "image/png" });

  // Scroll the Won column to its end: the headline figures and the column titles stay where they are.
  const won = region(page, "Won").locator('[data-part="cards"]');
  expect(await won.evaluate((el) => el.scrollHeight - el.clientHeight), "Won has more cards than fit").toBeGreaterThan(0);
  const titleBefore = (await region(page, "Won").getByRole("heading", { name: "Won" }).boundingBox())!;
  const figureBefore = (await page.getByRole("heading", { name: "Pipeline", level: 1 }).boundingBox())!;
  await won.evaluate((el) => (el.scrollTop = el.scrollHeight));
  await expect.poll(() => won.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await expect(page.getByRole("term").filter({ hasText: /^Open pipeline$/ })).toBeInViewport();
  await expect(region(page, "Won").getByRole("heading", { name: "Won" })).toBeInViewport();
  expect(await region(page, "Won").getByRole("heading", { name: "Won" }).boundingBox()).toEqual(titleBefore);
  expect(await page.getByRole("heading", { name: "Pipeline", level: 1 }).boundingBox()).toEqual(figureBefore);
  expect((await pageOverflow(page)).scrollY).toBe(0);
  // The other columns didn't move with it.
  expect(await region(page, "New").locator('[data-part="cards"]').evaluate((el) => el.scrollTop)).toBe(0);
  await testInfo.attach("pipeline-1440-won-scrolled", { body: await page.screenshot(), contentType: "image/png" });
});

test("P-8: at 1600 px with the full sidebar the board fits the window too", async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1600, height: 1000 });
  await page.goto("/pipeline");
  await expect(region(page, "Won").getByRole("article").first()).toBeVisible();
  await expect(page.getByText("Customers, deals and follow-ups in one place.")).toBeVisible();

  const overflow = await pageOverflow(page);
  expect(overflow.sideways).toBeLessThanOrEqual(0);
  expect(overflow.down).toBeLessThanOrEqual(0);
  const lanes = page.locator('[data-part="lanes"]');
  const lanesBox = (await lanes.boundingBox())!;
  expect(lanesBox.y + lanesBox.height).toBeLessThanOrEqual(1000);
  expect(await lanes.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
  for (const name of ["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]) {
    const box = (await region(page, name).boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(1600);
  }
  await testInfo.attach("pipeline-1600", { body: await page.screenshot(), contentType: "image/png" });
});

// ---------- N-5: 1280, 1440, 1600 and 1920 px ----------

const SCREENS = [
  { path: "/", heading: "Dashboard" },
  { path: "/organizations", heading: "Organizations" },
  { path: "/contacts", heading: "Contacts" },
  { path: "/deals", heading: "Deals" },
  { path: "/pipeline", heading: "Pipeline" },
];

for (const width of [1280, 1440, 1600, 1920]) {
  test(`N-5: at ${width} px every screen fits sideways, with its heading in view`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    for (const screen of SCREENS) {
      await page.goto(screen.path);
      await expect(page.getByRole("heading", { name: screen.heading, level: 1 })).toBeVisible();
      await page.waitForLoadState("networkidle");
      const overflow = await pageOverflow(page);
      expect(overflow.sideways, `${screen.heading} scrolls sideways at ${width} px`).toBeLessThanOrEqual(0);
      if (screen.path === "/pipeline" || screen.path === "/") {
        await testInfo.attach(`${screen.heading.toLowerCase()}-${width}`, { body: await page.screenshot(), contentType: "image/png" });
      }
    }
  });
}

test("N-5: the sidebar is a full panel from 1600 px and an icon rail below it", async ({ page }) => {
  await page.setViewportSize({ width: 1599, height: 900 });
  await page.goto("/");
  await expect(page.getByText("Customers, deals and follow-ups in one place.")).toHaveCount(0);
  await page.setViewportSize({ width: 1600, height: 900 });
  await expect(page.getByText("Customers, deals and follow-ups in one place.")).toBeVisible();
});
