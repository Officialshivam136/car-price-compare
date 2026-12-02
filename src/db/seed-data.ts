import { BRANDS } from "../lib/catalogue.ts";

// Fake dealers only: two for every brand, so each can be tried locally. The names, flag and
// .invalid addresses all mark them as test data.
const fake = (label: string, brand: string) => ({
  name: `TEST DATA: ${label} (fake)`,
  city: "Bijnor",
  brand,
  email: `${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}@test.invalid`,
  isTest: true,
});

// Short names that the automated tests rely on.
const NAMED: Record<string, string[]> = { Tata: ["Dealer A", "Dealer B"], Mahindra: ["Dealer M1", "Dealer M2"] };

export const TEST_DEALERS = BRANDS.flatMap((brand) =>
  (NAMED[brand] ?? [`${brand} dealer 1`, `${brand} dealer 2`]).map((label) => fake(label, brand)),
);
