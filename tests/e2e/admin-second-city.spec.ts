import { expect, test } from "@playwright/test";
import { E2E_ADMIN_PASSWORD, expectNoSidewaysScroll, fillQuote, requestQuotes, sendQuote, snapshot } from "./helpers.ts";

test("admin opens a second city, a request runs end to end, and a stale quote leaves the ranking", async ({ page }) => {
  await page.goto("/admin/dealers");
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByText("Wrong password.")).toBeVisible();
  await page.getByLabel("Password").fill(E2E_ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("heading", { name: "Requests" })).toBeVisible();

  // Phase 3 gate: a new city goes live through the admin page alone.
  await page.getByRole("link", { name: "Dealers" }).click();
  await page.getByLabel("Dealer name").fill("TEST DATA: Dealer C (fake)");
  await page.getByLabel("City").fill("Testpur");
  await page.getByLabel("Brand sold").selectOption("Tata");
  await page.getByLabel("Quote request email").fill("dealer-c@test.invalid");
  await page.getByLabel("Authorised dealer").check();
  await page.getByRole("button", { name: "Add dealer" }).click();
  await expect(page.getByRole("heading", { name: "Testpur" })).toBeVisible();
  await expect(page.getByLabel("Dealer name")).toHaveValue("");
  await expectNoSidewaysScroll(page);
  await snapshot(page, "admin-dealers");

  await requestQuotes(page, "Testpur");
  await expect(page.getByText("0 of 1 dealers have replied")).toBeVisible();
  const compareUrl = page.url();

  await page.goto("/admin");
  await expect(page.getByText("Waiting for the buyer to confirm by email.")).toBeVisible();
  await page.getByRole("link", { name: /Tata Nexon Base/ }).first().click();
  await page.getByRole("button", { name: "Confirm for the buyer" }).click();
  await expect(page.getByTestId("admin-quote")).toContainText("recorded only, not delivered");
  const requestUrl = page.url();
  await page.getByRole("link", { name: /quote link/ }).click();

  await fillQuote(page, "TESTCHASSIS00000C", 900_000);
  await sendQuote(page, 1_025_600);
  await expect(page.getByRole("heading", { name: "Your submitted quote" })).toBeVisible();

  await page.goto(compareUrl);
  await expect(page.getByTestId("quote")).toContainText("1 · Lowest total");
  await expect(page.getByTestId("quote")).toContainText("Authorised dealer");

  await page.goto(requestUrl);
  await expectNoSidewaysScroll(page);
  await snapshot(page, "admin-request");
  await page.getByRole("button", { name: "Mark as stale" }).click();
  await expect(page.getByRole("button", { name: "Restore to ranking" })).toBeVisible();

  await page.goto(compareUrl);
  await expect(page.getByText("No valid quotes yet.")).toBeVisible();
  await expect(page.getByTestId("quote")).toContainText("Stale");

  // A correction keeps the old version and gives the dealer a new link.
  await page.goto(requestUrl);
  await page.getByLabel("What needs correcting").fill("Insurance amount");
  await page.getByRole("button", { name: "Ask for a new quote" }).click();
  await expect(page.getByText("Earlier versions (1)")).toBeVisible();
  await page.getByRole("link", { name: /quote link/ }).click();
  await fillQuote(page, "TESTCHASSIS00000C", 910_000);
  await sendQuote(page, 1_035_600);
  await expect(page.getByRole("heading", { name: "Your submitted quote" })).toBeVisible();
  await page.goto(compareUrl);
  await expect(page.getByTestId("quote")).toContainText("₹10,35,600");

  await page.goto(requestUrl);
  await snapshot(page, "admin-request-corrected");
  await page.getByText("Delete this buyer’s data").click();
  await page.getByLabel("Yes, delete permanently").check();
  await page.getByRole("button", { name: "Delete request" }).click();
  await expect(page.getByText("No buyer requests yet.")).toBeVisible();
  await page.goto(compareUrl);
  await expect(page.getByRole("heading", { name: "Link not found" })).toBeVisible();

  await page.goto("/admin");
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/admin\/login/);
  await page.goto(requestUrl);
  await expect(page).toHaveURL(/\/admin\/login/);
});
