import fs from "node:fs";
import path from "node:path";
import { expect, test } from "../../fixtures";
import { awaitBootstrapTest } from "../../utils/await-bootstrap-test";

test(
  "exports and imports a runnable flow without overwriting the original",
  { tag: ["@release", "@workspace", "@api"] },
  async ({ page }) => {
    await awaitBootstrapTest(page, { skipModal: true, seedFlowIfEmpty: false });
    const ids: string[] = [];
    try {
      const flow = JSON.parse(
        fs.readFileSync(
          path.join(__dirname, "../../assets/a2a/echo-agent.json"),
          "utf8",
        ),
      );
      flow.name = `E2E Round Trip ${crypto.randomUUID().slice(0, 8)}`;
      flow.description =
        "Deterministic export/import verification without LLM credentials.";
      flow.data.nodes.find(
        (node) => node.data.type === "ChatInput",
      ).data.node.template.input_value.value = "Preserved input default";
      const created = await page.request.post("/api/v1/flows/", { data: flow });
      expect(created.ok(), await created.text()).toBeTruthy();
      const original = await created.json();
      ids.push(original.id);
      await page.goto(`/flow/${original.id}`);
      await page.getByRole("button", { name: "Share", exact: true }).click();
      await page.getByRole("menuitem", { name: "Export", exact: true }).click();
      const modal = page.getByRole("dialog", { name: "Export", exact: true });
      await expect(
        modal.getByRole("checkbox", { name: "Save with my API keys" }),
      ).not.toBeChecked();
      const downloaded = page.waitForEvent("download");
      await modal.getByRole("button", { name: "Export", exact: true }).click();
      const download = await downloaded;
      expect(await download.failure()).toBeNull();
      expect(download.suggestedFilename()).toBe(`${flow.name}.json`);
      const downloadPath = await download.path();
      expect(downloadPath).not.toBeNull();
      const buffer = fs.readFileSync(downloadPath!);
      const exported = JSON.parse(buffer.toString());
      expect(exported.name).toBe(flow.name);
      expect(exported.description).toBe(flow.description);
      expect(exported.data.nodes).toHaveLength(2);
      expect(exported.data.edges).toHaveLength(1);

      await page.goto("/");
      const uploaded = page.waitForResponse(
        (response) =>
          response.request().method() === "POST" &&
          new URL(response.url()).pathname === "/api/v1/flows/",
      );
      const chooser = page.waitForEvent("filechooser");
      await page
        .getByRole("button", { name: "Upload a flow", exact: true })
        .click();
      await (await chooser).setFiles({
        name: download.suggestedFilename(),
        mimeType: "application/json",
        buffer,
      });
      const response = await uploaded;
      expect(response.ok(), await response.text()).toBeTruthy();
      const imported = await response.json();
      ids.push(imported.id);
      await expect(
        page.getByRole("button", {
          name: `Open flow ${imported.name}`,
          exact: true,
        }),
      ).toBeVisible();
      expect(imported.id).not.toBe(original.id);
      expect(imported.name).toBe(`${flow.name} (1)`);
      expect(imported.description).toBe(flow.description);
      expect(imported.data.nodes.map((node) => node.data.type).sort()).toEqual([
        "ChatInput",
        "ChatOutput",
      ]);
      expect(imported.data.edges).toHaveLength(1);
      const input = imported.data.nodes.find(
        (node) => node.data.type === "ChatInput",
      );
      const output = imported.data.nodes.find(
        (node) => node.data.type === "ChatOutput",
      );
      expect(input.data.node.template.input_value.value).toBe(
        "Preserved input default",
      );
      expect(imported.data.edges[0]).toMatchObject({
        source: input.id,
        target: output.id,
      });
      const unchanged = await page.request.get(`/api/v1/flows/${original.id}`);
      expect(unchanged.ok()).toBeTruthy();
      expect((await unchanged.json()).name).toBe(flow.name);

      await page.goto(`/flow/${imported.id}`);
      await page.getByTestId("playground-btn-flow-io").click();
      await page
        .getByTestId("input-chat-playground")
        .fill("Round-trip echo verified");
      await page.getByTestId("button-send").click();
      await expect(
        page.getByText("Round-trip echo verified", { exact: true }),
      ).toHaveCount(2, { timeout: 60_000 });
      await page.getByTestId("playground-close-button").click();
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
