import { beforeAll, describe, expect, it } from "vitest";
import { createLocalDb, type Db } from "../../src/db/index.ts";
import { dealers } from "../../src/db/schema.ts";
import { validateQuote } from "../../src/lib/quote-validation.ts";
import { confirmRequest, createRequest, getComparison, getDealerView, listTestLinks, submitQuote } from "../../src/lib/service.ts";
import { goodQuote, TODAY } from "./fixtures.ts";

let db: Db;
beforeAll(async () => {
  db = await createLocalDb(); // in-memory
  await db.insert(dealers).values({ name: "TEST DATA: other city (fake)", city: "Elsewhere", email: "c@test.invalid", isTest: true });
});

const request = {
  make: "Tata",
  model: "Nexon",
  variant: "Base",
  fuel: "Petrol",
  transmission: "Manual",
  colour: "White",
  city: "Bijnor",
  financeNeeded: true,
  hasExchange: false,
  exchangeCar: null,
  buyerName: "Asha Verma",
  buyerPhone: "9876543210",
  buyerEmail: "asha@test.invalid",
};

async function newRequest() {
  const { shareToken, confirmToken } = await createRequest(db, request);
  await confirmRequest(db, confirmToken);
  const tokens = (await listTestLinks(db)).filter((l) => l.shareToken === shareToken).map((l) => l.quoteToken);
  return { shareToken, tokens };
}

describe("requests and quotes", () => {
  it("creates one pending quote per dealer in the request's city only", async () => {
    const { shareToken } = await newRequest();
    const comparison = await getComparison(db, shareToken);
    expect(comparison!.quotes.map((q) => q.status)).toEqual(["pending", "pending"]);
  });

  it("never exposes buyer phone, email or surname to the dealer or the comparison page", async () => {
    const { shareToken, tokens } = await newRequest();
    const seen = JSON.stringify([await getDealerView(db, tokens[0]), await getComparison(db, shareToken)]);
    expect(seen).toContain("Asha");
    for (const secret of ["Verma", request.buyerPhone, request.buyerEmail]) expect(seen).not.toContain(secret);
    // The comparison page must not hand out dealer submission tokens either.
    expect(JSON.stringify(await getComparison(db, shareToken))).not.toContain(tokens[0]);
  });

  it("stores a quote with its lines once and refuses a second submission", async () => {
    const { shareToken, tokens } = await newRequest();
    const result = validateQuote(goodQuote, TODAY);
    if (!result.ok) throw new Error("fixture should be valid");

    expect(await submitQuote(db, tokens[0], result.quote)).toBe(true);
    expect(await submitQuote(db, tokens[0], { ...result.quote, totalPaise: 1 })).toBe(false);
    expect(await submitQuote(db, "no-such-token", result.quote)).toBe(false);

    const received = (await getComparison(db, shareToken))!.quotes.find((q) => q.status === "received")!;
    expect(received.totalPaise).toBe(111_560_000);
    expect(received.lines).toHaveLength(7);
    expect(received.lines.reduce((sum, l) => sum + l.amountPaise, 0)).toBe(received.totalPaise);
  });

  it("returns nothing for unknown tokens", async () => {
    expect(await getDealerView(db, "nope")).toBeNull();
    expect(await getComparison(db, "nope")).toBeNull();
  });
});
