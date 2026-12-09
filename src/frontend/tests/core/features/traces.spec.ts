import fs from "node:fs";
import path from "node:path";
import { expect, test } from "../../fixtures";
import { awaitBootstrapTest } from "../../utils/await-bootstrap-test";

let flowId: string;
test.beforeEach(async ({ page }) => {
  flowId = "";
  await awaitBootstrapTest(page, { skipModal: true, seedFlowIfEmpty: false });
  const flow = JSON.parse(
    fs.readFileSync(
      path.join(__dirname, "../../assets/a2a/echo-agent.json"),
      "utf8",
    ),
  );
  const response = await page.request.post("/api/v1/flows/", {
    data: { ...flow, name: `E2E Traces ${crypto.randomUUID()}` },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  flowId = (await response.json()).id;
  await page.goto(`/flow/${flowId}`);
});

test.afterEach(async ({ page }) => {
  if (!flowId) return;
  const response = await page.request.delete("/api/v1/flows/", {
    data: [flowId],
  });
  expect(response.ok(), await response.text()).toBeTruthy();
});

test(
  "shows an empty Traces tab before any run",
  { tag: ["@release", "@workspace", "@api"] },
  async ({ page }) => {
    await page.getByTestId("sidebar-nav-traces").click();
    await expect(
      page.getByText("No Data Available", { exact: true }),
    ).toBeVisible();
    await page.getByTestId("traces-refresh-button").click();
    await expect(
      page.getByText("No Data Available", { exact: true }),
    ).toBeVisible();
  },
);

test(
  "records a successful run, opens its spans, downloads and clears its traces",
  { tag: ["@release", "@workspace", "@api"] },
  async ({ page }) => {
    // Requires a local backend with LANGFLOW_DEACTIVATE_TRACING=false.
    await page.getByTestId("playground-btn-flow-io").click();
    await page.getByTestId("input-chat-playground").fill("E2E trace echo");
    await page.getByTestId("button-send").click();
    await expect(page.getByText("E2E trace echo", { exact: true })).toHaveCount(
      2,
      {
        timeout: 60_000,
      },
    );
    await page.getByTestId("playground-close-button").click();
    await page.getByTestId("sidebar-nav-traces").click();

    const cell = page.getByRole("gridcell", { name: /E2E trace echo/ }).first();
    await expect
      .poll(
        async () => {
          await page.getByTestId("traces-refresh-button").click();
          return cell.isVisible();
        },
        {
          timeout: 60_000,
          message:
            "Successful run must produce a trace (enable backend tracing)",
        },
      )
      .toBe(true);
    await cell.click();
    await expect(page.getByTestId("trace-detail-view")).toBeVisible();
    await expect(page.getByTestId("span-tree")).toBeVisible();
    await expect(page.getByTestId("span-detail")).toBeVisible();
    await page.keyboard.press("Escape");

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download", exact: true }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe(`runs-${flowId}.json`);
    expect(await download.failure()).toBeNull();

    await page.getByTestId("traces-delete-all-button").click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Clear All", exact: true })
      .click();
    await expect(
      page.getByText("No Data Available", { exact: true }),
    ).toBeVisible();
  },
);
