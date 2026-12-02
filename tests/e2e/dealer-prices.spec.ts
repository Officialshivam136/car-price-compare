import { expect, test } from "@playwright/test";
import { expectNoSidewaysScroll, snapshot } from "./helpers.ts";

test("a dealer updates a listed price and buyers see the new figure", async ({ page }) => {
  await page.goto("/test/links");
  await page.getByText("Test dealers’ price list links").click();
  await page.locator("details").getByRole("link", { name: /Dealer A/ }).click();
  await expect(page.getByRole("heading", { name: "Your price list" })).toBeVisible();
  await expectNoSidewaysScroll(page);
  await snapshot(page, "price-list");

  const first = page.getByTestId("price").first();
  await first.getByLabel("Ex-showroom price").fill("5");
  await first.getByRole("button", { name: "Update price" }).click();
  await expect(first.getByText(/between 1,00,000/)).toBeVisible();
  await first.getByLabel("Ex-showroom price").fill("7,77,000");
  await first.getByRole("button", { name: "Update price" }).click();
  await expect(first).toContainText("₹7,77,000");

  await page.getByRole("link", { name: "Dealer prices" }).click();
  await page.getByLabel("Brand").selectOption("Tata");
  await page.getByRole("button", { name: "Show prices" }).click();
  await expect(page.getByText("Dummy data:")).toBeVisible();
  await expect(page.getByTestId("car-price").filter({ hasText: "₹7,77,000" })).toHaveCount(1);
  await expectNoSidewaysScroll(page);
  await snapshot(page, "prices");
});
