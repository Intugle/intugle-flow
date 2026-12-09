import type { Page } from "@playwright/test";
import { expect, test } from "../../fixtures";
import { awaitBootstrapTest } from "../../utils/await-bootstrap-test";

// The memory-base create modal requires an embeddings model to be enabled in
// the model catalog. Enable the OpenAI embeddings model the loopback stub can
// serve (OPENAI_BASE_URL points at the stub in the E2E harness), then pick it
// in the modal.
async function enableLoopbackEmbeddingsModel(page: Page) {
  const res = await page.request.post("/api/v1/models/enabled_models", {
    data: [
      {
        provider: "OpenAI",
        model_id: "text-embedding-3-small",
        enabled: true,
        model_type: "embeddings",
      },
    ],
  });
  expect(res.ok(), await res.text()).toBeTruthy();
}

async function selectEmbeddingModel(page: Page) {
  const combobox = page.getByTestId("memory-embedding-model");
  await expect(combobox).toBeVisible();
  await combobox.click();
  const option = page.getByTestId("OpenAI-text-embedding-3-small-option");
  await expect(option).toBeVisible({ timeout: 15_000 });
  await option.click();
  await expect(combobox).toContainText("text-embedding-3-small");
}

let flowId: string;
test.beforeEach(async ({ page }) => {
  flowId = "";
  await awaitBootstrapTest(page, { skipModal: true, seedFlowIfEmpty: false });
  await enableLoopbackEmbeddingsModel(page);
  const response = await page.request.post("/api/v1/flows/", {
    data: {
      name: `E2E Memories ${crypto.randomUUID()}`,
      data: { nodes: [], edges: [] },
    },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  flowId = (await response.json()).id;
  await page.goto(`/flow/${flowId}`);
  await page.getByTestId("sidebar-nav-memories").click();
});

test.afterEach(async ({ page }) => {
  if (!flowId) return;
  const response = await page.request.get(
    `/api/v1/memories/?flow_id=${flowId}`,
  );
  expect(response.ok(), await response.text()).toBeTruthy();
  const memories = await response.json();
  for (const memory of memories.items) {
    const deleted = await page.request.delete(`/api/v1/memories/${memory.id}`);
    expect(deleted.ok(), await deleted.text()).toBeTruthy();
  }
  const deleted = await page.request.delete("/api/v1/flows/", {
    data: [flowId],
  });
  expect(deleted.ok(), await deleted.text()).toBeTruthy();
});

test(
  "should create, inspect and delete a memory base from the Memories tab",
  { tag: ["@release", "@workspace", "@api"] },
  async ({ page }) => {
    const createButton = page.getByTestId("memories-create-button");
    await expect(createButton).toBeVisible({ timeout: 30_000 });
    await expect(page.getByTestId("memories-no-selection")).toBeVisible();
    await createButton.click();

    const memoryName = `E2E Memory ${Date.now()}`;
    await page.locator("#memory-name").fill(memoryName);
    await selectEmbeddingModel(page);
    await page.getByTestId("memory-create-submit").click();

    // The new memory shows up in the sidebar and is auto-selected with
    // auto-capture on.
    const item = page.getByTestId(`memory-item-${memoryName}`);
    await expect(item).toBeVisible({ timeout: 30_000 });
    await expect(item).toContainText(memoryName);
    await expect(page.getByTestId("memory-activate-switch")).toBeVisible();
    await expect(page.getByTestId("memory-activate-switch")).toBeChecked();

    // Deleting requires confirming the destructive dialog.
    await page.getByTestId("memory-delete-button").click();
    await page.getByTestId("btn_delete_delete_confirmation_modal").click();
    await expect(item).toBeHidden({ timeout: 30_000 });
    await expect(page.getByTestId("memories-no-selection")).toBeVisible();
  },
);

test(
  "should filter memory bases by name in the sidebar search",
  { tag: ["@release", "@workspace", "@api"] },
  async ({ page }) => {
    await page.getByTestId("memories-create-button").click();

    const memoryName = `Filter Me ${Date.now()}`;
    await page.locator("#memory-name").fill(memoryName);
    await selectEmbeddingModel(page);
    await page.getByTestId("memory-create-submit").click();

    const item = page.getByTestId(`memory-item-${memoryName}`);
    await expect(item).toBeVisible({ timeout: 30_000 });

    await page.getByTestId("memories-search-input").fill(memoryName);
    await expect(item).toBeVisible();

    await page.getByTestId("memories-search-input").fill("no-such-memory");
    await expect(item).toBeHidden();
    await expect(page.getByText(/no memories found/i)).toBeVisible();
  },
);
