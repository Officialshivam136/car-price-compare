import { TEST_DEALERS } from "../../src/db/seed-data.ts";
import { BRANDS, CATALOGUE } from "../../src/lib/catalogue.ts";
import { VARIANTS } from "../../src/lib/variants.ts";
import { describe, expect, it } from "vitest";
import { todayInIndia } from "../../src/lib/dates.ts";
import { parseRupees } from "../../src/lib/money.ts";
import { validateQuote } from "../../src/lib/quote-validation.ts";
import { missingFields, rankQuotes, type RankableQuote } from "../../src/lib/ranking.ts";
import { validateRequest } from "../../src/lib/request-validation.ts";
import { goodQuote, TODAY } from "./fixtures.ts";

const errorsFor = (changes: Record<string, string>) => {
  const result = validateQuote({ ...goodQuote, ...changes }, TODAY);
  return result.ok ? {} : result.errors;
};

describe("money", () => {
  it("parses Indian formatting into paise", () => {
    expect(parseRupees("₹12,34,567.5")).toBe(123456750);
    expect(parseRupees("0")).toBe(0);
  });
  it("rejects negatives, text and more than two decimals", () => {
    for (const bad of ["-5", "abc", "1.234", "", "1e5"]) expect(parseRupees(bad)).toBeNull();
  });
});

describe("all-in total", () => {
  it("is recalculated from the lines, subtracting the discount", () => {
    const result = validateQuote(goodQuote, TODAY);
    expect(result.ok && result.quote.totalPaise).toBe(111_560_000);
  });
  it("has no floating-point drift", () => {
    const result = validateQuote(
      { ...goodQuote, line_ex_showroom: "0.10", line_registration: "0.20", line_insurance: "0", line_fastag: "0", line_handling: "0", line_discount: "", total: "0.30" },
      TODAY,
    );
    expect(result.ok).toBe(true);
  });
  it("rejects a submitted total that does not match, even by one paisa", () => {
    expect(errorsFor({ total: "1115600.01" }).total).toMatch(/does not match/);
    expect(errorsFor({ total: "1125600" }).total).toMatch(/does not match/);
  });
  it("rejects a total that is not above zero", () => {
    expect(errorsFor({ line_discount: "2000000", total: "0" }).total).toBeDefined();
  });
});

describe("quote validation", () => {
  it("requires chassis number and manufacturing date", () => {
    const errors = errorsFor({ chassisNumber: " ", manufacturingDate: "" });
    expect(errors.chassisNumber).toBeDefined();
    expect(errors.manufacturingDate).toBeDefined();
  });
  it("requires a validity date strictly in the future", () => {
    expect(errorsFor({ validityDate: "" }).validityDate).toBeDefined();
    expect(errorsFor({ validityDate: "2026-12-01" }).validityDate).toBeDefined();
    expect(errorsFor({ validityDate: TODAY }).validityDate).toBeDefined();
    expect(errorsFor({ validityDate: "2026-12-03" }).validityDate).toBeUndefined();
  });
  it("rejects impossible and out-of-range dates", () => {
    expect(errorsFor({ validityDate: "2027-02-30" }).validityDate).toBeDefined();
    expect(errorsFor({ manufacturingDate: "2027-01-01" }).manufacturingDate).toBeDefined();
    expect(errorsFor({ deliveryDate: "2026-01-01" }).deliveryDate).toBeDefined();
  });
  it("requires the ex-showroom line and the binding confirmation", () => {
    expect(errorsFor({ line_ex_showroom: "" }).line_ex_showroom).toBeDefined();
    expect(errorsFor({ binding: "" }).binding).toBeDefined();
  });
  it("accepts blank optional details", () => {
    expect(errorsFor({ stockLocation: "", deliveryDate: "" })).toEqual({});
  });
  it("uses the India date, not the UTC date", () => {
    expect(todayInIndia(new Date("2026-12-01T20:00:00Z"))).toBe("2026-12-02");
  });
});

describe("request validation", () => {
  const open = { Tata: ["Bijnor"], Mahindra: ["Elsewhere"] };
  const raw = {
    make: "Tata",
    model: "Nexon",
    variant: "Base",
    fuel: "Petrol",
    transmission: "Manual",
    colour: "White",
    city: "Bijnor",
    buyerName: "Test Buyer",
    buyerPhone: "+91 98765-43210",
    buyerEmail: "buyer@test.invalid",
    consent: "on",
  };
  it("accepts only a model of the chosen brand, in a city with that brand", () => {
    const wrongModel = validateRequest({ ...raw, model: "Thar" }, open);
    expect(!wrongModel.ok && Object.keys(wrongModel.errors)).toEqual(["model"]);
    const wrongCity = validateRequest({ ...raw, make: "Mahindra", model: "Thar" }, open);
    expect(!wrongCity.ok && Object.keys(wrongCity.errors)).toEqual(["city"]);
  });
  it("requires fuel and gearbox, and only electric choices for an electric-only model", () => {
    const none = validateRequest({ ...raw, fuel: "", transmission: "" }, open);
    expect(!none.ok && Object.keys(none.errors)).toEqual(["fuel", "transmission"]);
    const petrolEv = validateRequest({ ...raw, model: "Nexon EV" }, open);
    expect(!petrolEv.ok && Object.keys(petrolEv.errors)).toEqual(["fuel", "transmission"]);
    expect(validateRequest({ ...raw, model: "Nexon EV", fuel: "Electric", transmission: "Automatic" }, open).ok).toBe(true);
  });
  it("requires consent", () => {
    const result = validateRequest({ ...raw, consent: "" }, open);
    expect(!result.ok && Object.keys(result.errors)).toEqual(["consent"]);
  });
  it("normalises the phone number", () => {
    const result = validateRequest(raw, open);
    expect(result.ok && result.request.buyerPhone).toBe("9876543210");
  });
  it("keeps a 10-digit number that starts with 91", () => {
    const result = validateRequest({ ...raw, buyerPhone: "9123456789" }, open);
    expect(result.ok && result.request.buyerPhone).toBe("9123456789");
  });
  it("rejects a city with no dealers and an unnamed exchange car", () => {
    const result = validateRequest({ ...raw, city: "Elsewhere", hasExchange: "on" }, open);
    expect(!result.ok && Object.keys(result.errors).sort()).toEqual(["city", "exchangeCar"]);
  });
});

describe("ranking", () => {
  const quote = (id: string, changes: Partial<RankableQuote>) => ({
    id,
    status: "received" as const,
    totalPaise: 100,
    validityDate: "2026-12-10",
    deliveryDate: "2026-12-20",
    stockLocation: "Yard",
    lines: ["ex_showroom", "registration", "insurance", "tcs", "fastag", "handling"].map((code) => ({ code })),
    ...changes,
  });

  it("orders by total and never ranks expired or pending quotes", () => {
    const result = rankQuotes(
      [
        quote("dear", { totalPaise: 300 }),
        quote("cheap-but-expired", { totalPaise: 1, validityDate: "2026-12-01" }),
        quote("cheap", { totalPaise: 200 }),
        { ...quote("waiting", {}), status: "pending" as const },
      ],
      TODAY,
    );
    expect(result.ranked.map((q) => q.id)).toEqual(["cheap", "dear"]);
    expect(result.expired.map((q) => q.id)).toEqual(["cheap-but-expired"]);
    expect(result.pending.map((q) => q.id)).toEqual(["waiting"]);
  });
  it("keeps a quote valid through its validity date", () => {
    expect(rankQuotes([quote("today", { validityDate: TODAY })], TODAY).ranked).toHaveLength(1);
  });
  it("lists missing fields", () => {
    expect(missingFields(quote("full", {}))).toEqual([]);
    expect(missingFields(quote("gaps", { deliveryDate: null, lines: [{ code: "ex_showroom" }] }))).toContain("Insurance");
    expect(missingFields(quote("gaps", { deliveryDate: null }))).toEqual(["Delivery date"]);
  });
});

describe("catalogue", () => {
  it("lists variants only for models in the catalogue, without repeats", () => {
    for (const [brand, models] of Object.entries(VARIANTS)) {
      for (const [model, trims] of Object.entries(models)) {
        expect(CATALOGUE[brand]).toContain(model);
        expect(new Set(trims).size).toBe(trims.length);
      }
    }
  });
  it("lists models once for every brand, and gives each brand two fake dealers with unique emails", () => {
    for (const brand of BRANDS) {
      expect(CATALOGUE[brand].length).toBeGreaterThan(0);
      expect(new Set(CATALOGUE[brand]).size).toBe(CATALOGUE[brand].length);
      expect(TEST_DEALERS.filter((dealer) => dealer.brand === brand)).toHaveLength(2);
    }
    expect(new Set(TEST_DEALERS.map((dealer) => dealer.email)).size).toBe(TEST_DEALERS.length);
  });
});
