import { expect, type Page } from "@playwright/test";

/** Local test values for the throwaway end-to-end database only. */
export const E2E_ADMIN_PASSWORD = "e2e-only-admin-value";
export const E2E_SESSION_SECRET = "e2e-only-session-secret-0123456789abcdef";

export const isoDaysFromNow = (days: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date(Date.now() + days * 86_400_000));

export async function expectNoSidewaysScroll(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(overflow).toBeLessThanOrEqual(0);
}

/** Saves phone and desktop screenshots for a visual check. */
export async function snapshot(page: Page, name: string) {
  const phone = page.viewportSize()!;
  await page.screenshot({ path: `test-results/shots/${name}-mobile.png`, fullPage: true });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.screenshot({ path: `test-results/shots/${name}-desktop.png`, fullPage: true });
  await page.setViewportSize(phone);
}

export async function requestQuotes(page: Page, city: string) {
  await page.goto("/");
  await page.getByLabel("Brand").selectOption("Tata");
  await page.getByLabel("Model").selectOption("Nexon");
  await page.getByLabel("Variant").selectOption({ label: "Other (type it)" });
  await page.getByLabel("Variant").fill("Base");
  await page.getByLabel("Fuel").selectOption("Petrol");
  await page.getByLabel("Gearbox").selectOption("Manual");
  await page.getByLabel("Colour").fill("White");
  await page.getByLabel("City").selectOption(city);
  await page.getByLabel("I need finance").check();
  await page.getByLabel("Your name").fill("Asha Verma");
  await page.getByLabel("Mobile number").fill("98765 43210");
  await page.getByLabel("Email").fill("asha@test.invalid");
  await page.getByLabel(/I agree to my details/).check();
  await page.getByRole("button", { name: "Request quotes" }).click();
  await expect(page).toHaveURL(/\/compare\//);
  await expect(page.getByText(/Check your email and confirm/)).toBeVisible();
}

/** Fills the dealer form, leaving the total and submission to the caller. */
export async function fillQuote(page: Page, chassis: string, exShowroom: number) {
  await page.getByLabel("Chassis number").fill(chassis);
  await page.getByLabel("Manufacturing date").fill(isoDaysFromNow(-45));
  await page.getByLabel("Stock location").fill("Test yard");
  await page.getByLabel("Delivery date").fill(isoDaysFromNow(10));
  await page.getByLabel("Price valid until").fill(isoDaysFromNow(7));
  await page.getByLabel("Ex-showroom price (incl. GST)").fill(String(exShowroom));
  await page.getByLabel("Road tax and registration").fill("80000");
  await page.getByLabel("Insurance").fill("40000");
  await page.getByLabel("TCS").fill("0");
  await page.getByLabel("FASTag").fill("600");
  await page.getByLabel("Handling / logistics charges").fill("5000");
  await page.getByLabel(/I confirm this on-road price is binding/).check();
}

export async function sendQuote(page: Page, total: number) {
  await page.getByLabel("All-in total").fill(String(total));
  await page.getByRole("button", { name: "Submit binding quote" }).click();
}
