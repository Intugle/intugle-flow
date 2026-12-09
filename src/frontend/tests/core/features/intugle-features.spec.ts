import { expect, test } from "../../fixtures";
import { awaitBootstrapTest } from "../../utils/await-bootstrap-test";

test(
  "should brand the app as Intugle Flow across the shell",
  { tag: ["@release", "@workspace"] },
  async ({ page }) => {
    await awaitBootstrapTest(page, { skipModal: true, seedFlowIfEmpty: false });

    // Document title follows the rebrand on every page shell.
    await expect(page).toHaveTitle(/Intugle Flow/);

    await expect(page.getByTestId("app-header")).toBeVisible();
    await expect(page.locator('a[href*="github.com/langflow"]')).toHaveCount(0);
  },
);

test(
  "should keep upstream community links out of the shell and offer theme controls",
  { tag: ["@release", "@workspace"] },
  async ({ page }) => {
    await awaitBootstrapTest(page, { skipModal: true, seedFlowIfEmpty: false });

    // The fork removes the GitHub/Discord community entry points entirely:
    // no link to the upstream repo anywhere in the shell.
    await expect(page.locator('a[href*="github.com/langflow"]')).toHaveCount(0);

    // Theme toggling stays available as a direct header button.
    const themeButton = page.getByTestId("theme_button");
    await expect(themeButton).toBeVisible();
    const initiallyDark = await themeButton.getAttribute("aria-pressed");
    await themeButton.click();
    await expect(themeButton).toHaveAttribute(
      "aria-pressed",
      initiallyDark === "true" ? "false" : "true",
    );
    await expect(page.locator("#body.dark")).toHaveCount(
      initiallyDark === "true" ? 0 : 1,
    );
    await themeButton.click();
    await expect(themeButton).toHaveAttribute("aria-pressed", initiallyDark!);
    await expect(page.locator("#body.dark")).toHaveCount(
      initiallyDark === "true" ? 1 : 0,
    );
  },
);
