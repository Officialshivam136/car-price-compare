import { BRANDS } from "./catalogue.ts";
import type { Errors } from "./quote-validation.ts";

export type ValidDealer = { name: string; city: string; brand: string; email: string; authorised: boolean; active: boolean };

/**
 * `knownCities` lets "bijnor " join the existing "Bijnor" rather than becoming a second city.
 */
export function validateDealer(
  raw: Record<string, string>,
  knownCities: readonly string[],
): { ok: true; dealer: ValidDealer } | { ok: false; errors: Errors } {
  const errors: Errors = {};
  const get = (name: string) => (raw[name] ?? "").replace(/\s+/g, " ").trim();

  const name = get("name");
  if (!name) errors.name = "Dealer name is required.";
  else if (name.length > 120) errors.name = "Keep this under 120 characters.";

  let city = get("city");
  if (!city) errors.city = "City is required.";
  else if (city.length > 60) errors.city = "Keep this under 60 characters.";
  city = knownCities.find((known) => known.toLowerCase() === city.toLowerCase()) ?? city;

  const brand = get("brand");
  if (!BRANDS.includes(brand)) errors.brand = "Choose the brand this dealer sells.";

  const email = get("email");
  if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(email) || email.length > 120) errors.email = "Enter one valid email address.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, dealer: { name, city, brand, email, authorised: get("authorised") === "on", active: get("active") === "on" } };
}
