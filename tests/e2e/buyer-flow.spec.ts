import { expect, test, type Page } from "@playwright/test";
import { expectNoSidewaysScroll, fillQuote, requestQuotes, sendQuote, snapshot } from "./helpers.ts";

async function submitQuote(page: Page, dealerUrl: string, chassis: string, exShowroom: number) {
  await page.goto(dealerUrl);
  await expectNoSidewaysScroll(page);
  await snapshot(page, "dealer");
  await expect(page.getByText("Buyer request from Asha")).toBeVisible();
  await expect(page.locator("body")).not.toContainText("9876543210");
  await expect(page.locator("body")).not.toContainText("asha@test.invalid");

  await fillQuote(page, chassis, exShowroom);

  // A wrong total is rejected and the typed values survive.
  await sendQuote(page, 1);
  await expect(page.getByText(/The total does not match/)).toBeVisible();
  await expect(page.getByLabel("Chassis number")).toHaveValue(chassis);

  await sendQuote(page, exShowroom + 125_600);
  await expect(page.getByRole("heading", { name: "Your submitted quote" })).toBeVisible();
}

test("buyer requests quotes, two dealers reply, comparison ranks them", async ({ page }) => {
  await page.goto("/");
  await expectNoSidewaysScroll(page);
  await snapshot(page, "home");
  await page.getByRole("button", { name: "Request quotes" }).click();
  await expect(page.getByText("Choose a model from the list.")).toBeVisible();

  await requestQuotes(page, "Bijnor");
  await expect(page.getByText("0 of 2 dealers have replied")).toBeVisible();
  const compareUrl = page.url();

  await page.goto("/test/links");
  const early = await page.getByRole("link", { name: /Dealer A/ }).first().getAttribute("href");
  await page.goto(early!);
  await expect(page.getByRole("heading", { name: "Link not found" })).toBeVisible();

  await page.goto("/test/links");
  await page.getByRole("link", { name: "Confirm as the buyer" }).first().click();
  await page.getByRole("button", { name: "Confirm and send to dealers" }).click();
  await expect(page).toHaveURL(compareUrl);
  await expect(page.getByText(/Check your email and confirm/)).toHaveCount(0);

  await page.goto("/test/links");
  const dealerA = await page.getByRole("link", { name: /Dealer A/ }).first().getAttribute("href");
  const dealerB = await page.getByRole("link", { name: /Dealer B/ }).first().getAttribute("href");

  await submitQuote(page, dealerA!, "TESTCHASSIS00000A", 1_050_000);
  await submitQuote(page, dealerB!, "TESTCHASSIS00000B", 1_000_000);

  await page.goto(compareUrl);
  const cards = page.getByTestId("quote");
  await expect(cards).toHaveCount(2);
  await expect(cards.nth(0)).toContainText("Dealer B");
  await expect(cards.nth(0)).toContainText("₹11,25,600");
  await expect(cards.nth(1)).toContainText("Dealer A");
  await cards.nth(0).getByText("Price breakdown").click();
  await expectNoSidewaysScroll(page);
  await expect(page.getByRole("button", { name: "Copy share link" })).toBeVisible();
  await snapshot(page, "comparison");
});
