// Seeds the fake test dealers into the Postgres at DATABASE_URL. Safe to run twice.
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { dealers } from "../src/db/schema.ts";
import { TEST_DEALERS } from "../src/db/seed-data.ts";
import { seedTestPrices } from "../src/db/seed-prices.ts";

const url = process.env.DATABASE_URL;
if (!url) {
  console.log("DATABASE_URL is not set. The local embedded database seeds itself; nothing to do.");
  process.exit(0);
}

const client = postgres(url, { prepare: false });
const db = drizzle(client);
await db.insert(dealers).values(TEST_DEALERS).onConflictDoNothing();
await seedTestPrices(db);
await client.end();
console.log(`Seeded ${TEST_DEALERS.length} test dealers.`);
