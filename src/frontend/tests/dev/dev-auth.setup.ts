import path from "node:path";
import { expect, test } from "@playwright/test";

const authState =
  process.env.INTUGLE_FLOW_AUTH_STATE ??
  path.resolve(__dirname, "../../playwright/.auth/dev.json");

test("authenticate the Intugle Flow dev session", async ({ page }) => {
  test.setTimeout(10 * 60 * 1000);
  await page.goto("/flows");
  await expect(
    page.getByRole("button", { name: "New Flow", exact: true }),
  ).toBeVisible({ timeout: 9 * 60 * 1000 });
  await page.context().storageState({ path: authState });
});
