import { expect, test } from "../../fixtures";
import { awaitBootstrapTest } from "../../utils/await-bootstrap-test";
import { fillLocalMcpServerCommand } from "../../utils/fill-local-mcp-server-command";
import { openAddMcpServerModal } from "../../utils/open-add-mcp-server-modal";

test(
  "discovers and runs a local MCP tool, then removes its server",
  { tag: ["@release", "@workspace", "@api"] },
  async ({ page }) => {
    await awaitBootstrapTest(page, { skipModal: true, seedFlowIfEmpty: false });
    const created = await page.request.post("/api/v1/flows/", {
      data: {
        name: `E2E MCP ${crypto.randomUUID()}`,
        data: { nodes: [], edges: [] },
      },
    });
    expect(created.ok(), await created.text()).toBeTruthy();
    const flowId = (await created.json()).id;
    const serverName = `e2e-mcp-${crypto.randomUUID().slice(0, 8)}`;
    let serverCreated = false;
    try {
      await page.goto(`/flow/${flowId}`);
      await page.getByTestId("sidebar-nav-mcp").click();
      await openAddMcpServerModal(page, { source: "sidebar" });
      await page.getByTestId("stdio-tab").click();
      await page.getByTestId("stdio-name-input").fill(serverName);
      await fillLocalMcpServerCommand(page);
      const saved = page.waitForResponse(
        (r) =>
          r.request().method() === "POST" &&
          new URL(r.url()).pathname === `/api/v2/mcp/servers/${serverName}`,
      );
      await page.getByTestId("add-mcp-server-button").click();
      const response = await saved;
      expect(response.ok(), await response.text()).toBeTruthy();
      serverCreated = true;
      await expect(page.getByTestId("add-mcp-server-button")).toBeHidden();
      await page.getByTestId(`add-component-button-${serverName}`).click();
      const node = page.getByRole("application", { name: "MCP Tools node" });
      await expect(node).toBeVisible();
      await node.getByTestId("dropdown_str_tool").click();
      await page.getByTestId("fetch-0-option").click();
      await node
        .getByTestId("anchor-popover-anchor-input-url")
        .getByRole("textbox")
        .fill("https://example.test/e2e");
      await node
        .getByRole("button", { name: "Run component", exact: true })
        .click();
      const inspect = node
        .getByRole("button", { name: "Inspect output", exact: true })
        .first();
      await expect(inspect).toBeEnabled({ timeout: 60_000 });
      const onboarding = page.getByRole("button", {
        name: "Dismiss assistant onboarding tooltip",
      });
      if (await onboarding.isVisible()) await onboarding.click();
      await inspect.click();
      const output = page
        .getByRole("dialog")
        .filter({ hasText: "loopback content for https://example.test/e2e" });
      await expect(output).toBeVisible();
      await output
        .getByRole("button", { name: "Close", exact: true })
        .first()
        .click();
      await expect(output).toBeHidden();
      await page.getByTestId("settings_button").click();
      await page.getByTestId("sidebar-nav-MCP Servers").click();
      await page.getByTestId(`mcp-server-menu-button-${serverName}`).click();
      await page.getByRole("menuitem", { name: "Delete", exact: true }).click();
      await page.getByTestId("btn_delete_delete_confirmation_modal").click();
      await expect(
        page.getByTestId(`mcp-server-menu-button-${serverName}`),
      ).toBeHidden();
      serverCreated = false;
    } finally {
      if (serverCreated) {
        const deleted = await page.request.delete(
          `/api/v2/mcp/servers/${serverName}`,
        );
        expect(deleted.ok(), await deleted.text()).toBeTruthy();
      }
      const deleted = await page.request.delete("/api/v1/flows/", {
        data: [flowId],
      });
      expect(deleted.ok(), await deleted.text()).toBeTruthy();
    }
  },
);
