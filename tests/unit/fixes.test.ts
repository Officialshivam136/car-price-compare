import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { createLocalDb, type Db } from "../../src/db/index.ts";
import { emailLog, quoteHistory, quoteLines, quotes, requests } from "../../src/db/schema.ts";
import { deleteRequest, getAdminRequest, reopenQuote } from "../../src/lib/admin.ts";
import type { Email, Mailer } from "../../src/lib/email.ts";
import {
  emailBuyerAboutQuote,
  emailBuyerConfirmation,
  emailDealerForQuote,
  emailDealersForRequest,
} from "../../src/lib/notifications.ts";
import { validateQuote } from "../../src/lib/quote-validation.ts";
import { confirmRequest, createRequest, getConfirmation, getDealerView, submitQuote } from "../../src/lib/service.ts";
import { goodQuote, TODAY } from "./fixtures.ts";

let db: Db;
beforeAll(async () => {
  db = await createLocalDb();
});

const buyer = {
  make: "Tata",
  model: "Nexon",
  variant: "Base",
  fuel: "Petrol",
  transmission: "Manual",
  colour: "White",
  city: "Bijnor",
  financeNeeded: false,
  hasExchange: false,
  exchangeCar: null,
  buyerName: "Asha Verma",
  buyerPhone: "9876543210",
  buyerEmail: "asha@test.invalid",
};

const sent: Email[] = [];
const mailer: Mailer = async (email) => {
  sent.push(email);
  return "sent";
};

const valid = () => {
  const result = validateQuote(goodQuote, TODAY);
  if (!result.ok) throw new Error("fixture should be valid");
  return result.quote;
};

describe("email confirmation", () => {
  it("keeps dealers out until the buyer confirms, and gives the buyer both links", async () => {
    sent.length = 0;
    const made = await createRequest(db, buyer);
    const token = (await getAdminRequest(db, made.id))!.quotes[0].quote.token;

    await emailBuyerConfirmation(db, made.id, mailer);
    await emailDealersForRequest(db, made.id, mailer);
    expect(sent.map((e) => e.to)).toEqual([buyer.buyerEmail]);
    expect(sent[0].text).toContain(`/confirm/${made.confirmToken}`);
    expect(sent[0].text).toContain(`/compare/${made.shareToken}`);
    expect(await getDealerView(db, token)).toBeNull();
    expect(await submitQuote(db, token, valid())).toBe(false);

    expect(await confirmRequest(db, made.confirmToken)).toBe(made.id);
    expect(await confirmRequest(db, made.confirmToken)).toBeNull();
    expect(await getDealerView(db, token)).not.toBeNull();
    expect(await submitQuote(db, token, valid())).toBe(true);
  });

  it("expires after seven days", async () => {
    const made = await createRequest(db, buyer);
    const later = new Date(Date.now() + 8 * 86_400_000);
    expect((await getConfirmation(db, made.confirmToken, later))!.expired).toBe(true);
    expect(await confirmRequest(db, made.confirmToken, later)).toBeNull();
  });
});

describe("brands", () => {
  it("sends a request only to dealers of that brand", async () => {
    const made = await createRequest(db, { ...buyer, make: "Mahindra", model: "Thar" });
    const names = (await getAdminRequest(db, made.id))!.quotes.map((q) => q.dealerName);
    expect(names).toEqual(["TEST DATA: Dealer M1 (fake)", "TEST DATA: Dealer M2 (fake)"]);
  });
});

describe("corrections and deletion", () => {
  it("keeps the old version, kills the old link, emails again, and deletes everything", async () => {
    const made = await createRequest(db, buyer);
    await confirmRequest(db, made.confirmToken);
    await emailDealersForRequest(db, made.id, mailer);
    const first = (await getAdminRequest(db, made.id))!.quotes[0].quote;
    expect(await reopenQuote(db, first.id, "too early")).toBe(false);
    await submitQuote(db, first.token, valid());
    await emailBuyerAboutQuote(db, first.token, mailer);

    expect(await reopenQuote(db, first.id, "Insurance amount")).toBe(true);
    const row = (await getAdminRequest(db, made.id))!.quotes.find((q) => q.quote.id === first.id)!;
    expect(row.quote.status).toBe("pending");
    expect(row.lines).toHaveLength(0);
    expect(row.history[0]).toMatchObject({ totalPaise: 111_560_000, reason: "Insurance amount" });
    expect((row.history[0].snapshot as { lines: unknown[] }).lines).toHaveLength(7);
    expect(await getDealerView(db, first.token)).toBeNull();

    sent.length = 0;
    await emailDealerForQuote(db, first.id, mailer, "Insurance amount");
    expect(sent[0].text).toContain("corrected quote");
    expect(sent[0].text).toContain(row.quote.token);
    await submitQuote(db, row.quote.token, valid());
    await emailBuyerAboutQuote(db, row.quote.token, mailer);
    expect(sent).toHaveLength(2);

    await deleteRequest(db, made.id);
    expect(await db.select().from(requests).where(eq(requests.id, made.id))).toHaveLength(0);
    expect(await db.select().from(quotes).where(eq(quotes.requestId, made.id))).toHaveLength(0);
    for (const table of [quoteLines, quoteHistory, emailLog])
      expect(await db.select().from(table).where(eq(table.quoteId, first.id))).toHaveLength(0);
  });
});
