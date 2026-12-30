import { expect, test } from "../support/fixtures";

// These are expected to fail: they prove the guard in the fixtures catches what it should.

test.fail("G-9: a console error fails the test", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => console.error("this should be caught"));
});

test.fail("G-9: a thrown page error fails the test", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => {
    setTimeout(() => {
      throw new Error("this should be caught");
    }, 0);
  });
  await page.waitForTimeout(100);
});

test.fail("G-9: a request to another address fails the test", async ({ page }) => {
  await page.route("http://outside.example/**", (route) =>
    route.fulfill({ status: 200, headers: { "access-control-allow-origin": "*" }, body: "ok" }),
  );
  await page.goto("/");
  await page.evaluate(() => fetch("http://outside.example/tracker"));
});

test("G-9: a clean visit passes the guard", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
});
