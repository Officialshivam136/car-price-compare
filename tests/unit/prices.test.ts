import { beforeAll, describe, expect, it } from "vitest";
import { createLocalDb, type Db } from "../../src/db/index.ts";
import { dealers } from "../../src/db/schema.ts";
import {
  getDealerPriceList,
  listPublicPrices,
  parsePrice,
  removePrice,
  savePrice,
  updatePrice,
  validatePrice,
} from "../../src/lib/prices.ts";

let db: Db;
let tokens: { a: string; b: string };
beforeAll(async () => {
  db = await createLocalDb();
  const rows = await db.select().from(dealers);
  const token = (name: string) => rows.find((d) => d.name === `TEST DATA: ${name} (fake)`)!.priceToken!;
  tokens = { a: token("Dealer A"), b: token("Dealer B") };
});

const raw = { model: "Nexon", variant: "Pure", fuel: "Petrol", transmission: "Manual", price: "9,50,000" };

describe("dealer price lists", () => {
  it("seeds dummy prices for fake dealers and hides them from a live site", async () => {
    expect((await getDealerPriceList(db, tokens.a))!.prices.length).toBeGreaterThan(0);
    expect((await listPublicPrices(db, { brand: "Tata", includeTest: true })).length).toBeGreaterThan(0);
    expect(await listPublicPrices(db, { includeTest: false })).toHaveLength(0);
    expect(await getDealerPriceList(db, "nope")).toBeNull();
  });

  it("rejects another brand's model, wrong powertrain and implausible prices", () => {
    const bad = validatePrice({ ...raw, model: "Thar", price: "950" }, "Tata");
    expect(!bad.ok && Object.keys(bad.errors).sort()).toEqual(["model", "price"]);
    const ev = validatePrice({ ...raw, model: "Nexon EV" }, "Tata");
    expect(!ev.ok && Object.keys(ev.errors)).toEqual(["fuel", "transmission"]);
    expect(parsePrice("-500000")).toBeNull();
  });

  it("adds, replaces, updates and removes only the owner's prices", async () => {
    const mine = (await getDealerPriceList(db, tokens.a))!;
    const other = (await getDealerPriceList(db, tokens.b))!;
    const result = validatePrice(raw, "Tata");
    if (!result.ok) throw new Error("should be valid");
    const find = async () =>
      (await getDealerPriceList(db, tokens.a))!.prices.filter((p) => p.model === "Nexon" && p.variant === "Pure");

    await savePrice(db, mine.dealer.id, result.price);
    await savePrice(db, mine.dealer.id, { ...result.price, exShowroomPaise: 96_000_000 });
    expect((await find()).map((p) => p.exShowroomPaise)).toEqual([96_000_000]);

    const [row] = await find();
    await updatePrice(db, other.dealer.id, row.id, 1_00_00_000);
    await removePrice(db, other.dealer.id, row.id);
    expect((await find()).map((p) => p.exShowroomPaise)).toEqual([96_000_000]);

    await updatePrice(db, mine.dealer.id, row.id, 97_000_000);
    expect((await find())[0].exShowroomPaise).toBe(97_000_000);
    await removePrice(db, mine.dealer.id, row.id);
    expect(await find()).toHaveLength(0);
  });
});
