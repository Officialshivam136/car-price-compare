import { randomBytes } from "node:crypto";
import { and, asc, eq, type SQL } from "drizzle-orm";
import type { Db } from "../db/index.ts";
import { dealerPrices, dealers } from "../db/schema.ts";
import { CATALOGUE } from "./catalogue.ts";
import { parseRupees } from "./money.ts";
import { fuelsFor, gearboxesFor } from "./powertrain.ts";
import type { Errors } from "./quote-validation.ts";

// Dealers' listed ex-showroom prices. These are indicative only; the binding figure is a quote.

export type ValidPrice = {
  model: string;
  variant: string;
  fuel: string;
  transmission: string;
  exShowroomPaise: number;
};

const MIN_PAISE = 1_00_000 * 100;
const MAX_PAISE = 20_00_00_000 * 100;

export function parsePrice(input: string): number | null {
  const paise = parseRupees(input);
  return paise !== null && paise >= MIN_PAISE && paise <= MAX_PAISE ? paise : null;
}

export const PRICE_ERROR = "Enter a price in rupees between 1,00,000 and 20,00,00,000.";

export function validatePrice(
  raw: Record<string, string>,
  brand: string,
): { ok: true; price: ValidPrice } | { ok: false; errors: Errors } {
  const errors: Errors = {};
  const get = (name: string) => (raw[name] ?? "").trim();
  const model = get("model");
  if (!CATALOGUE[brand]?.includes(model)) errors.model = "Choose a model.";
  const variant = get("variant").replace(/\s+/g, " ");
  if (!variant) errors.variant = "Variant is required.";
  else if (variant.length > 80) errors.variant = "Keep this under 80 characters.";
  const fuel = get("fuel");
  if (!fuelsFor(model).includes(fuel)) errors.fuel = "Choose a fuel.";
  const transmission = get("transmission");
  if (!gearboxesFor(model).includes(transmission)) errors.transmission = "Choose a gearbox.";
  const exShowroomPaise = parsePrice(get("price"));
  if (exShowroomPaise === null) errors.price = PRICE_ERROR;

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, price: { model, variant, fuel, transmission, exShowroomPaise: exShowroomPaise! } };
}

/** The dealer holding this private link, with their own price list. */
export async function getDealerPriceList(db: Db, token: string) {
  const [dealer] = await db
    .select({ id: dealers.id, name: dealers.name, brand: dealers.brand, city: dealers.city, isTest: dealers.isTest })
    .from(dealers)
    .where(eq(dealers.priceToken, token));
  if (!dealer) return null;
  const prices = await db
    .select()
    .from(dealerPrices)
    .where(eq(dealerPrices.dealerId, dealer.id))
    .orderBy(asc(dealerPrices.model), asc(dealerPrices.variant), asc(dealerPrices.fuel));
  return { dealer, prices };
}

/** Adds a price, or replaces the one already listed for the same version. */
export async function savePrice(db: Db, dealerId: number, price: ValidPrice) {
  await db
    .insert(dealerPrices)
    .values({ dealerId, ...price })
    .onConflictDoUpdate({
      target: [dealerPrices.dealerId, dealerPrices.model, dealerPrices.variant, dealerPrices.fuel, dealerPrices.transmission],
      set: { exShowroomPaise: price.exShowroomPaise, updatedAt: new Date() },
    });
}

// Both of these are scoped by dealer as well as row, so one dealer cannot touch another's prices.
export async function updatePrice(db: Db, dealerId: number, priceId: number, exShowroomPaise: number) {
  await db
    .update(dealerPrices)
    .set({ exShowroomPaise, updatedAt: new Date() })
    .where(and(eq(dealerPrices.id, priceId), eq(dealerPrices.dealerId, dealerId)));
}

export async function removePrice(db: Db, dealerId: number, priceId: number) {
  await db.delete(dealerPrices).where(and(eq(dealerPrices.id, priceId), eq(dealerPrices.dealerId, dealerId)));
}

/** What buyers see. Fake dealers' dummy prices are left out unless `includeTest` is set. */
export async function listPublicPrices(db: Db, filter: { brand?: string; city?: string; includeTest: boolean }) {
  const where: SQL[] = [eq(dealers.active, true)];
  if (filter.brand) where.push(eq(dealers.brand, filter.brand));
  if (filter.city) where.push(eq(dealers.city, filter.city));
  if (!filter.includeTest) where.push(eq(dealers.isTest, false));
  return db
    .select({
      id: dealerPrices.id,
      brand: dealers.brand,
      city: dealers.city,
      dealerName: dealers.name,
      isTest: dealers.isTest,
      model: dealerPrices.model,
      variant: dealerPrices.variant,
      fuel: dealerPrices.fuel,
      transmission: dealerPrices.transmission,
      exShowroomPaise: dealerPrices.exShowroomPaise,
      updatedAt: dealerPrices.updatedAt,
    })
    .from(dealerPrices)
    .innerJoin(dealers, eq(dealerPrices.dealerId, dealers.id))
    .where(and(...where))
    .orderBy(asc(dealers.brand), asc(dealerPrices.model), asc(dealerPrices.variant), asc(dealerPrices.exShowroomPaise))
    .limit(500);
}

/** Creates or replaces a dealer's private price link. Replacing stops the old one working. */
export async function resetPriceToken(db: Db, dealerId: number) {
  await db.update(dealers).set({ priceToken: randomBytes(18).toString("base64url") }).where(eq(dealers.id, dealerId));
}
