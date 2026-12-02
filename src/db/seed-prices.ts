import { randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { CATALOGUE } from "../lib/catalogue.ts";
import { isElectricOnly } from "../lib/powertrain.ts";
import { VARIANTS } from "../lib/variants.ts";
import { dealerPrices, dealers } from "./schema.ts";

// MADE-UP prices for the fake dealers. They are not market prices and must never be shown as real.
const BASE_LAKH: Record<string, number> = {
  "Maruti Suzuki": 6, Renault: 6, Nissan: 7, Tata: 8, Hyundai: 8, Citroen: 8, Mahindra: 10, Kia: 10,
  Honda: 10, Toyota: 11, MG: 11, Skoda: 11, Volkswagen: 12, Force: 17, Jeep: 20, VinFast: 18, BYD: 27,
  Isuzu: 22, MINI: 45, Tesla: 60, Audi: 48, BMW: 50, "Mercedes-Benz": 52, Volvo: 55, Lexus: 70,
  "Land Rover": 80, Porsche: 110,
};

/** Gives each fake dealer a price link and a few dummy prices, once. */
export async function seedTestPrices(db: PgDatabase<PgQueryResultHKT, Record<string, unknown>>) {
  const unpriced = await db
    .select()
    .from(dealers)
    .where(and(eq(dealers.isTest, true), isNull(dealers.priceToken)));

  for (const dealer of unpriced) {
    await db.update(dealers).set({ priceToken: randomBytes(18).toString("base64url") }).where(eq(dealers.id, dealer.id));
    // A steady difference between dealers, so the list has something to compare.
    const dealerExtra = (dealer.id % 5) * 5_000;
    const rows = (CATALOGUE[dealer.brand] ?? []).slice(0, 4).map((model, index) => {
      const lakh = (BASE_LAKH[dealer.brand] ?? 10) * (1 + index * 0.18);
      const electric = isElectricOnly(model);
      return {
        dealerId: dealer.id,
        model,
        variant: VARIANTS[dealer.brand]?.[model]?.[0] ?? "Base",
        fuel: electric ? "Electric" : "Petrol",
        transmission: electric || lakh >= 20 ? "Automatic" : "Manual",
        exShowroomPaise: (Math.round(lakh * 10) * 10_000 + dealerExtra) * 100,
      };
    });
    if (rows.length > 0) await db.insert(dealerPrices).values(rows).onConflictDoNothing();
  }
}
