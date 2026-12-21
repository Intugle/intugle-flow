import { expect, test } from "../fixtures";

test(
  "authenticated dev shell inventories flows without changing them",
  { tag: ["@release", "@workspace", "@api"] },
  async ({ page }, testInfo) => {
    const navigation = await page.goto("/flows");
    expect(navigation?.ok()).toBeTruthy();
    await expect(page).toHaveTitle(/Flows \| Intugle Flow/);
    await expect(
      page.getByRole("button", { name: "New Flow", exact: true }),
    ).toBeVisible({ timeout: 60_000 });

    const response = await page.request.get("/api/v1/flows/", {
      params: { get_all: "true", page: 1, size: 100 },
    });
    expect(response.ok(), await response.text()).toBeTruthy();
    const body = await response.json();
    const flows = Array.isArray(body) ? body : (body.flows ?? body.items ?? []);
    expect(flows.length).toBeGreaterThan(0);

    await testInfo.attach("dev-flow-inventory.json", {
      contentType: "application/json",
      body: JSON.stringify(
        flows.map((flow) => ({
          id: flow.id,
          name: flow.name,
          folder_id: flow.folder_id,
          updated_at: flow.updated_at,
          nodes: flow.data?.nodes?.length ?? null,
          edges: flow.data?.edges?.length ?? null,
        })),
        null,
        2,
      ),
    });
  },
);
