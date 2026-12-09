import fs from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { expect, test } from "../../fixtures";
import { awaitBootstrapTest } from "../../utils/await-bootstrap-test";

// Two no-LLM agents (the same fixtures the backend a2a tests use, with canvas
// positions added so the editor can render them). Echo returns the caller's
// message; the human-input flow pauses for an approve/reject decision.
const readFlow = (name: string) =>
  JSON.parse(
    fs.readFileSync(path.join(__dirname, "../../assets/a2a", name), "utf-8"),
  );
const ECHO_FLOW = readFlow("echo-agent.json");
const HUMAN_INPUT_FLOW = readFlow("human-input-agent.json");
let seededFlowIds: string[] = [];

// Ineligible: a chat input but no chat output, so A2A has no reply channel.
// Derive it from the echo flow (drop the ChatOutput + edges) instead of
// carrying a second big asset.
const INELIGIBLE_FLOW = (() => {
  const flow = readFlow("echo-agent.json");
  flow.name = "A2A Ineligible (no chat output)";
  flow.data.edges = [];
  flow.data.nodes = flow.data.nodes.filter(
    (n: { data?: { type?: string } }) => n.data?.type !== "ChatOutput",
  );
  return flow;
})();

// Seed a flow straight through the API using the page's auto-login session, so
// we don't have to build a runnable agent by hand on the canvas.
async function seedFlow(
  page: Page,
  flow: unknown,
  opts: {
    flowType: "agent" | "workflow";
    published?: boolean;
    folderId?: string;
  },
): Promise<string> {
  const res = await page.request.post("/api/v1/flows/", {
    data: {
      ...(flow as Record<string, unknown>),
      name: `${(flow as { name: string }).name} ${crypto.randomUUID()}`,
      flow_type: opts.flowType,
      a2a_enabled: !!opts.published,
      ...(opts.folderId ? { folder_id: opts.folderId } : {}),
    },
  });
  expect(res.ok(), await res.text()).toBeTruthy();
  const id = (await res.json()).id as string;
  seededFlowIds.push(id);
  return id;
}

async function openAgentTab(page: Page, flowId: string) {
  await page.goto(`/flow/${flowId}`);
  // The tab is available for every flow; it renders its own three states.
  await expect(page.getByTestId("sidebar-nav-agent")).toBeVisible({
    timeout: 30000,
  });
  await page.getByTestId("sidebar-nav-agent").click();
  await expect(page.getByTestId("agent-publish-switch")).toBeVisible();
}

// If the flow's folder is apikey-gated, the live JSON-RPC endpoint needs an
// x-api-key. Mint one and paste it; on a public folder the field never shows.
async function fillTestKeyIfNeeded(page: Page) {
  // Both fixtures list session_id after the live card and its authentication settings render.
  await expect(page.getByText("session_id", { exact: true })).toBeVisible({
    timeout: 30000,
  });
  const keyField = page.getByTestId("agent-test-apikey");
  if (await keyField.isVisible().catch(() => false)) {
    const r = await page.request.post("/api/v1/api_key/", {
      data: { name: "a2a-e2e" },
    });
    expect(r.ok(), await r.text()).toBeTruthy();
    await keyField.fill((await r.json()).api_key);
  }
}

async function sendMessage(page: Page, text: string) {
  await page.getByTestId("agent-test-input").fill(text);
  await page.getByTestId("agent-test-send").click();
}

test.describe("A2A Agent tab", () => {
  test.beforeEach(() => {
    seededFlowIds = [];
  });
  test.afterEach(async ({ page }) => {
    if (!seededFlowIds.length) return;
    const response = await page.request.delete("/api/v1/flows/", {
      data: seededFlowIds,
    });
    expect(response.ok(), await response.text()).toBeTruthy();
  });
  test(
    "shows the tab for every flow and gates serving on chat I/O",
    { tag: ["@release", "@api"] },
    async ({ page }) => {
      await awaitBootstrapTest(page, { skipModal: true });

      // Ineligible flow (chat input, no chat output): tab is there, but serving
      // is blocked with guidance to add the missing half.
      const ineligibleId = await seedFlow(page, INELIGIBLE_FLOW, {
        flowType: "workflow",
      });
      await openAgentTab(page, ineligibleId);
      await expect(page.getByTestId("agent-status")).toHaveText("Unavailable");
      await expect(page.getByTestId("agent-publish-switch")).toBeDisabled();
      await expect(
        page.getByText("Add a chat output", { exact: false }),
      ).toBeVisible();

      // Eligible flow (chat in + out): the serve toggle is live.
      const eligibleId = await seedFlow(page, ECHO_FLOW, {
        flowType: "workflow",
      });
      await openAgentTab(page, eligibleId);
      await expect(page.getByTestId("agent-status")).toHaveText("Draft");
      await expect(page.getByTestId("agent-publish-switch")).toBeEnabled();
    },
  );

  test(
    "previews and publishes the agent card",
    { tag: ["@release", "@api"] },
    async ({ page }) => {
      await awaitBootstrapTest(page, { skipModal: true });
      const flowId = await seedFlow(page, ECHO_FLOW, {
        flowType: "agent",
        published: false,
      });
      await openAgentTab(page, flowId);

      // Draft: no live card, honest "publish to preview" note.
      await expect(page.getByTestId("agent-status")).toHaveText("Draft");
      await expect(
        page.getByText("Publish to preview the input contract", {
          exact: false,
        }),
      ).toBeVisible();

      // Publish + save.
      await page.getByTestId("agent-publish-switch").click();
      await page.getByTestId("agent-save").click();

      // Live: the resolved card is fetched, so the input contract appears.
      await expect(page.getByTestId("agent-status")).toHaveText("Live", {
        timeout: 30000,
      });
      await expect(page.getByText("Input contract")).toBeVisible();
      await expect(page.getByText("input_value")).toBeVisible();
      await expect(page.getByText("session_id")).toBeVisible();
      await expect(page.getByTestId("agent-card-url")).toHaveValue(
        /\/api\/v1\/a2a\/.+\/\.well-known\/agent-card\.json$/,
      );
    },
  );

  test(
    "runs a multi-turn conversation over the live endpoint",
    { tag: ["@release", "@api"] },
    async ({ page }) => {
      await awaitBootstrapTest(page, { skipModal: true });
      const flowId = await seedFlow(page, ECHO_FLOW, {
        flowType: "agent",
        published: true,
      });
      await openAgentTab(page, flowId);
      await fillTestKeyIfNeeded(page);

      const transcript = page.getByTestId("agent-transcript");

      await sendMessage(page, "hello a2a");
      // The echo agent completes and returns the message verbatim.
      await expect(transcript.getByText("completed")).toBeVisible({
        timeout: 60000,
      });
      await expect(transcript.getByText("hello a2a").last()).toBeVisible();

      // A second turn threads onto the same conversation (contextId).
      await sendMessage(page, "second turn");
      await expect(page.getByText("2 turns")).toBeVisible({ timeout: 60000 });
      await expect(transcript.getByText("second turn").last()).toBeVisible();
    },
  );

  test(
    "pauses on input-required and resumes to completed",
    { tag: ["@release", "@api"] },
    async ({ page }) => {
      await awaitBootstrapTest(page, { skipModal: true });
      const flowId = await seedFlow(page, HUMAN_INPUT_FLOW, {
        flowType: "agent",
        published: true,
      });
      await openAgentTab(page, flowId);
      await fillTestKeyIfNeeded(page);

      const transcript = page.getByTestId("agent-transcript");

      // The flow pauses for a decision and surfaces the prompt.
      await sendMessage(page, "start");
      await expect(transcript.getByText("needs input")).toBeVisible({
        timeout: 60000,
      });
      await expect(transcript.getByText("Approve this?").first()).toBeVisible();

      // Approving resumes the same task through to completion.
      await sendMessage(page, "Approve");
      await expect(transcript.getByText("completed")).toBeVisible({
        timeout: 60000,
      });
    },
  );

  test(
    "A2A Agent component calls a published internal agent and returns its reply",
    { tag: ["@release", "@api"] },
    async ({ page }) => {
      await awaitBootstrapTest(page, { skipModal: true });
      // Publish the echo agent (returns the caller's message verbatim).
      const echoId = await seedFlow(page, ECHO_FLOW, {
        flowType: "agent",
        published: true,
      });
      const echoResponse = await page.request.get(`/api/v1/flows/${echoId}`);
      expect(echoResponse.ok()).toBeTruthy();
      const echo = await echoResponse.json();
      const callerId = await seedFlow(
        page,
        { name: "E2E A2A Caller", data: { nodes: [], edges: [] } },
        { flowType: "workflow", folderId: echo.folder_id },
      );
      await page.goto(`/flow/${callerId}`);

      // Add the A2A Agent component on a fresh canvas.
      await page.getByTestId("sidebar-search-input").click();
      await page.getByTestId("sidebar-search-input").fill("a2a");
      const addButton = page
        .getByRole("button", { name: "Add A2A Agent to canvas" })
        .last();
      await expect(addButton).toBeVisible({ timeout: 30_000 });
      await addButton.click();

      const a2aNode = page.getByRole("application", {
        name: "A2A Agent node",
      });
      await expect(a2aNode).toBeVisible();

      // Internal mode: pick the published echo agent from this project.
      await a2aNode.getByRole("tab", { name: "Internal" }).click();
      await a2aNode.getByTestId("dropdown_str_agent_name_selected").click();
      await page
        .getByRole("option", { name: echo.name, exact: true })
        .first()
        .click({ timeout: 30_000 });

      // Send a known message and run the component; the echo agent replies
      // with the same text through internal published-flow execution.
      await a2aNode
        .getByTestId("textarea_str_input_value")
        .fill("hello echo agent");
      await a2aNode
        .getByRole("button", { name: "Run component", exact: true })
        .click();
      const inspect = a2aNode.getByRole("button", {
        name: "Inspect output",
        exact: true,
      });
      await expect(inspect).toBeEnabled({ timeout: 60_000 });
      await inspect.click();
      await expect(
        page.getByRole("dialog").filter({ hasText: "hello echo agent" }),
      ).toBeVisible();
    },
  );
});
