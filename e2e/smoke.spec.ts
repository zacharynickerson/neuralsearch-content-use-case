import { expect, test } from "@playwright/test";

test.describe("MYOB RAG demo smoke", () => {
  test("home page shows assistant title and retrieval badge", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /MYOB support assistant/i }),
    ).toBeVisible();
    await expect(
      page.getByText("Retrieval: Algolia NeuralSearch"),
    ).toBeVisible();
  });

  test("architecture modal opens and closes", async ({ page }) => {
    await page.goto("/");
    await page
      .getByRole("button", {
        name: /How this architecture supports MYOB/i,
      })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /MYOB & Algolia for support RAG/i }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Got it" }).click();
    await expect(page.getByRole("dialog")).not.toBeVisible();
  });

  test("chat input and send control are present", async ({ page }) => {
    await page.goto("/");
    await expect(
      page.getByPlaceholder("Ask a support question…"),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Send" })).toBeVisible();
  });
});
