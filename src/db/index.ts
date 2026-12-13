import { mkdirSync } from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema.ts";
import { TEST_DEALERS } from "./seed-data.ts";
import { seedTestPrices } from "./seed-prices.ts";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

/** Embedded Postgres, migrated and seeded. `dataDir` omitted means in-memory (used by tests). */
export async function createLocalDb(dataDir?: string): Promise<Db> {
  if (dataDir) mkdirSync(dataDir, { recursive: true });
  const db = drizzlePglite(new PGlite(dataDir), { schema });
  await migrate(db, { migrationsFolder: path.join(process.cwd(), "drizzle") });
  // Test dealers are added only for a brand with no dealers, so admin edits are not undone.
  const existing = await db.selectDistinct({ brand: schema.dealers.brand }).from(schema.dealers);
  const missing = TEST_DEALERS.filter((dealer) => !existing.some((row) => row.brand === dealer.brand));
  if (missing.length > 0) await db.insert(schema.dealers).values(missing).onConflictDoNothing();
  await seedTestPrices(db);
  return db;
}

async function connect(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (url) {
    // prepare: false keeps this compatible with pooled connections (Neon, Supabase).
    // Hosted databases must be reached over TLS; a local one usually has none.
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
    return drizzlePostgres(postgres(url, { prepare: false, max: 5, ssl: local ? false : "require" }), { schema });
  }
  if (process.env.VERCEL) throw new Error("DATABASE_URL must be set on Vercel.");
  return createLocalDb(process.env.PGLITE_DIR ?? path.join(process.cwd(), ".data", "pglite"));
}

// Cached on globalThis so dev-mode reloads do not open the embedded database twice.
const globalForDb = globalThis as unknown as { dbPromise?: Promise<Db> };

export function getDb(): Promise<Db> {
  globalForDb.dbPromise ??= connect().catch((error) => {
    globalForDb.dbPromise = undefined;
    throw error;
  });
  return globalForDb.dbPromise;
}
