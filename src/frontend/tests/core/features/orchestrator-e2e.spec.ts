import fs from "node:fs";
import path from "node:path";
import { expect, test } from "../../fixtures";
import { awaitBootstrapTest } from "../../utils/await-bootstrap-test";

test(
  "orchestrates a published A2A agent as a tool using the loopback model",
  { tag: ["@release", "@workspace", "@api"] },
  async ({ page }) => {
    await awaitBootstrapTest(page, { skipModal: true, seedFlowIfEmpty: false });
    const ids: string[] = [];
    try {
      const echo = JSON.parse(
        fs.readFileSync(
          path.join(__dirname, "../../assets/a2a/echo-agent.json"),
          "utf8",
        ),
      );
      const published = await page.request.post("/api/v1/flows/", {
        data: {
          ...echo,
          name: `E2E Specialist ${crypto.randomUUID()}`,
          flow_type: "agent",
          a2a_enabled: true,
        },
      });
      expect(published.ok(), await published.text()).toBeTruthy();
      const specialist = await published.json();
      ids.push(specialist.id);
      const flow = JSON.parse(
        fs.readFileSync(
          path.resolve(
            __dirname,
            "../../../../backend/base/langflow/initial_setup/starter_projects/Simple Agent.json",
          ),
          "utf8",
        ),
      );
      flow.data.nodes = flow.data.nodes.filter((n) =>
        ["ChatInput", "Agent", "ChatOutput"].includes(n.data.type),
      );
      const nodeIds = new Set(flow.data.nodes.map((n) => n.id));
      flow.data.edges = flow.data.edges.filter(
        (e) => nodeIds.has(e.source) && nodeIds.has(e.target),
      );
      const agent = flow.data.nodes.find((n) => n.data.type === "Agent");
      agent.data.node.template.model.value = [
        { name: "gpt-4o-mini", provider: "OpenAI" },
      ];
      agent.data.node.template.api_key.value = "langflow-loopback-test-key";
      agent.data.node.template.api_key.load_from_db = false;
      agent.data.node.template.system_prompt.value =
        "Call the specialist tool when requested, then summarize its reply.";
      agent.data.node.template.add_current_date_tool.value = false;
      agent.data.node.template.add_calculator_tool.value = false;
      const created = await page.request.post("/api/v1/flows/", {
        data: {
          ...flow,
          name: `E2E Orchestrator ${crypto.randomUUID()}`,
          folder_id: specialist.folder_id,
        },
      });
      expect(created.ok(), await created.text()).toBeTruthy();
      const caller = await created.json();
      ids.push(caller.id);
      await page.goto(`/flow/${caller.id}`);
      await page.getByTestId("sidebar-search-input").fill("a2a");
      await page
        .getByRole("button", { name: "Add A2A Agent to canvas" })
        .last()
        .click();
      const a2a = page.getByRole("application", { name: "A2A Agent node" });
      await a2a.getByRole("tab", { name: "Internal", exact: true }).click();
      await a2a.getByTestId("dropdown_str_agent_name_selected").click();
      await page
        .getByRole("option", { name: specialist.name, exact: true })
        .click();
      await a2a.getByRole("button", { name: "Tool Mode", exact: true }).click();
      const title = await a2a
        .getByText("A2A Agent", { exact: true })
        .boundingBox();
      expect(title).not.toBeNull();
      await page.mouse.move(
        title!.x + title!.width / 2,
        title!.y + title!.height / 2,
      );
      await page.mouse.down();
      await page.mouse.move(
        title!.x + title!.width / 2 + 400,
        title!.y + title!.height / 2 + 300,
        { steps: 20 },
      );
      await page.mouse.up();
      await page.keyboard.press("ControlOrMeta+Digit1");
      const source = a2a.getByRole("button", {
        name: /Output handle for Toolset/,
      });
      const target = page.getByRole("button", {
        name: "Input handle for Tools on node Agent",
        exact: true,
      });
      await source.dispatchEvent("mousedown", { button: 0 });
      await source.click();
      await target.click();
      await expect(page.locator(".react-flow__edge")).toHaveCount(3);

      await page.getByTestId("playground-btn-flow-io").click();
      await page
        .getByTestId("input-chat-playground")
        .fill(
          'CALL_TOOL: send_to_agent {"input_value":"E2E specialist tool reply"}',
        );
      await page.getByTestId("button-send").click();
      await expect(
        page.getByText(/This is a deterministic response from/).last(),
      ).toBeVisible({ timeout: 90_000 });
      await page.getByTestId("playground-close-button").click();
      await page.getByTestId("sidebar-nav-traces").click();
      const cell = page.getByRole("gridcell", { name: /CALL_TOOL/ }).first();
      await expect
        .poll(
          async () => {
            await page.getByTestId("traces-refresh-button").click();
            return cell.isVisible();
          },
          { timeout: 60_000 },
        )
        .toBe(true);
      await cell.click();
      await expect(page.getByTestId("span-tree")).toContainText("A2A");
      const tree = page.getByTestId("span-tree");
      const collapsed = tree.locator(
        '[role="treeitem"][aria-expanded="false"]',
      );
      for (let count = 0; count < 20 && (await collapsed.count()); count++) {
        await collapsed.first().getByRole("button").click();
      }
      await expect(collapsed).toHaveCount(0);
      await tree.getByText("send_to_agent", { exact: true }).click();
      await expect(page.getByTestId("span-detail")).toContainText(
        "E2E specialist tool reply",
      );
    } finally {
      if (ids.length) {
        const deleted = await page.request.delete("/api/v1/flows/", {
          data: ids,
        });
        expect(deleted.ok(), await deleted.text()).toBeTruthy();
      }
    }
  },
);
