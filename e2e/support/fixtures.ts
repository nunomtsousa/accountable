/**
 * The test every spec imports. Before each test it restores the sample data and fixes the browser's
 * clock. After each test it fails if the console showed an error, the page threw, or anything
 * asked for an address other than the app's own server.
 *
 * A spec that deliberately makes requests fail (the error-state checks) sets
 * `test.use({ allowNetworkErrors: true })`. Only the browser's "Failed to load resource" messages
 * are then let through; page errors and outside requests still fail the test.
 */
import { expect, test as base, type Page } from "@playwright/test";

import { resetData } from "./api";
import { NOW, WEB_ORIGIN } from "./env";

export { expect };

export const test = base.extend<{ cleanRun: void; allowNetworkErrors: boolean }>({
  allowNetworkErrors: [false, { option: true }],
  cleanRun: [
    async ({ page, context, request, allowNetworkErrors }, use) => {
      await resetData(request);
      await context.clock.setFixedTime(NOW);

      const problems: string[] = [];
      const watch = (p: Page) => {
        p.on("console", (message) => {
          if (message.type() !== "error") return;
          if (allowNetworkErrors && message.text().startsWith("Failed to load resource")) return;
          problems.push(`console error: ${message.text()}`);
        });
        p.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
      };
      watch(page);
      context.on("page", watch);
      context.on("request", (req) => {
        const url = new URL(req.url());
        const local = url.protocol === "data:" || url.protocol === "blob:" || url.origin === WEB_ORIGIN;
        if (!local) problems.push(`request to another address: ${req.url()}`);
      });

      await use();
      expect(problems, "The browser reported problems").toEqual([]);
    },
    { auto: true },
  ],
});
