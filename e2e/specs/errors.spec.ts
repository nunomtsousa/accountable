import { expect, test } from "../support/fixtures";

// The API is unreachable: every request to /api fails the way a stopped server does.
// The predicate matches the path prefix only. A glob like **/api/** would also catch the app's own src/api modules.
const isApi = (url: URL) => url.pathname.startsWith("/api/");

async function stopApi(page: import("@playwright/test").Page) {
  await page.route(isApi, (route) => route.abort("connectionrefused"));
}

test.describe("with the API stopped", () => {
  test.use({ allowNetworkErrors: true });

  test("G-7: each list says what failed, offers Try again, and tries again when clicked", async ({ page }) => {
    await stopApi(page);
    for (const [path, what] of [
      ["/organizations", "organizations"],
      ["/contacts", "contacts"],
      ["/deals", "deals"],
    ] as const) {
      await page.goto(path);
      await expect(page.getByRole("alert")).toContainText(`Couldn’t load ${what}`);
      await expect(page.getByRole("alert")).toContainText("Can't reach the Accountable server.");
      await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
    }
    await page.unrouteAll();
    await page.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("alert")).toHaveCount(0);
    await expect(page.getByRole("heading", { name: "Deals", level: 1 })).toBeVisible();
  });

  test("G-7: the dashboard and pipeline say what failed instead of going blank", async ({ page }) => {
    await stopApi(page);
    await page.goto("/");
    await expect(page.getByText("Can't reach the Accountable server.").first()).toBeVisible();
    await page.goto("/pipeline");
    await expect(page.getByText("Can't reach the Accountable server.").first()).toBeVisible();
  });

  test("G-7: a failed save keeps its dialog open and gives the reason", async ({ page }) => {
    await page.goto("/organizations");
    await stopApi(page);
    await page.getByRole("button", { name: "Add organization" }).first().click();
    const dialog = page.getByRole("dialog", { name: "Add organization" });
    await dialog.getByLabel(/Name/).fill("Will not save");
    await dialog.getByRole("button", { name: "Save organization" }).click();
    await expect(dialog.getByRole("alert")).toContainText("Can't reach the Accountable server.");
    await expect(dialog).toBeVisible();
  });
});
