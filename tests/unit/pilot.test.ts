import { beforeAll, describe, expect, it } from "vitest";
import { createLocalDb, type Db } from "../../src/db/index.ts";
import { getAdminRequest, listDealers, saveDealer, setQuoteStale } from "../../src/lib/admin.ts";
import { adminConfig, createSession, passwordMatches, sessionIsValid } from "../../src/lib/admin-session.ts";
import { validateDealer } from "../../src/lib/dealer-validation.ts";
import type { Email, Mailer } from "../../src/lib/email.ts";
import { emailBuyerAboutQuote, emailDealersForRequest } from "../../src/lib/notifications.ts";
import { validateQuote } from "../../src/lib/quote-validation.ts";
import { quoteState, rankQuotes } from "../../src/lib/ranking.ts";
import { allowAttempt, resetAttempts } from "../../src/lib/rate-limit.ts";
import { confirmRequest, createRequest, getComparison, listAvailability, submitQuote } from "../../src/lib/service.ts";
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

function recorder(fail = false) {
  const sent: Email[] = [];
  const mailer: Mailer = async (email) => {
    if (fail) throw new Error("provider down");
    sent.push(email);
    return "sent";
  };
  return { sent, mailer };
}

async function confirmed() {
  const made = await createRequest(db, buyer);
  await confirmRequest(db, made.confirmToken);
  return made;
}

const submit = async (token: string) => {
  const result = validateQuote(goodQuote, TODAY);
  if (!result.ok) throw new Error("fixture should be valid");
  await submitQuote(db, token, result.quote);
};

describe("dealer and buyer emails", () => {
  it("emails each dealer once, with only the first name and their own link", async () => {
    const { id } = await confirmed();
    const { sent, mailer } = recorder();
    await emailDealersForRequest(db, id, mailer);
    await emailDealersForRequest(db, id, mailer);

    expect(sent).toHaveLength(2);
    const { quotes } = (await getAdminRequest(db, id))!;
    for (const email of sent) {
      expect(email.text).toContain("Asha");
      for (const secret of ["Verma", buyer.buyerPhone, buyer.buyerEmail]) expect(email.text + email.subject).not.toContain(secret);
      expect(quotes.filter((q) => email.text.includes(q.quote.token))).toHaveLength(1);
    }
  });

  it("records a failure and allows a retry", async () => {
    const { id } = await confirmed();
    await emailDealersForRequest(db, id, recorder(true).mailer);
    let rows = (await getAdminRequest(db, id))!.quotes;
    expect(rows.map((r) => r.emailStatus)).toEqual(["failed", "failed"]);
    expect(quoteState(rows[0].quote, rows[0].emailStatus, TODAY)).toBe("not_sent");

    await emailDealersForRequest(db, id, recorder().mailer);
    rows = (await getAdminRequest(db, id))!.quotes;
    expect(rows.map((r) => r.emailStatus)).toEqual(["sent", "sent"]);
  });

  it("emails the buyer once per quote that arrives, without any dealer link", async () => {
    const { id, shareToken } = await confirmed();
    const tokens = (await getAdminRequest(db, id))!.quotes.map((q) => q.quote.token);
    const { sent, mailer } = recorder();

    await emailBuyerAboutQuote(db, tokens[0], mailer); // nothing submitted yet
    expect(sent).toHaveLength(0);
    for (const token of tokens) {
      await submit(token);
      await emailBuyerAboutQuote(db, token, mailer);
      await emailBuyerAboutQuote(db, token, mailer);
    }
    expect(sent.map((e) => e.to)).toEqual([buyer.buyerEmail, buyer.buyerEmail]);
    expect(sent[0].text).toContain(`/compare/${shareToken}`);
    for (const token of tokens) expect(sent[0].text).not.toContain(token);
  });
});

describe("stale quotes", () => {
  it("drop out of the ranking and can be restored", async () => {
    const { id, shareToken } = await confirmed();
    const [first] = (await getAdminRequest(db, id))!.quotes;
    await setQuoteStale(db, first.quote.id, true); // ignored while pending
    await submit(first.quote.token);
    const ranking = async () => rankQuotes((await getComparison(db, shareToken))!.quotes, TODAY);
    expect((await ranking()).ranked).toHaveLength(1);

    await setQuoteStale(db, first.quote.id, true);
    expect((await ranking()).ranked).toHaveLength(0);
    expect((await ranking()).stale).toHaveLength(1);

    await setQuoteStale(db, first.quote.id, false);
    expect((await ranking()).ranked).toHaveLength(1);
  });
});

describe("dealer management", () => {
  const raw = { name: "TEST DATA: new (fake)", city: "  testpur ", brand: "Tata", email: "n@test.invalid", authorised: "on", active: "on" };

  it("adds a new city with no code change and hides it when its dealers are inactive", async () => {
    const result = validateDealer(raw, ["Bijnor"]);
    if (!result.ok) throw new Error("should be valid");
    expect(await saveDealer(db, result.dealer)).toBe(true);
    expect(await saveDealer(db, result.dealer)).toBe(false);
    expect((await listAvailability(db)).Tata).toEqual(["Bijnor", "testpur"]);
    expect((await listAvailability(db)).Mahindra).toEqual(["Bijnor"]);

    const added = (await listDealers(db)).find((d) => d.name === raw.name)!;
    await saveDealer(db, { ...result.dealer, active: false }, added.id);
    expect((await listAvailability(db)).Tata).toEqual(["Bijnor"]);
  });

  it("reuses an existing city's spelling and rejects bad input", () => {
    const joined = validateDealer({ ...raw, city: "BIJNOR" }, ["Bijnor"]);
    expect(joined.ok && joined.dealer.city).toBe("Bijnor");
    const bad = validateDealer({ name: "", city: "", email: "a@b.com, c@d.com" }, []);
    expect(!bad.ok && Object.keys(bad.errors).sort()).toEqual(["brand", "city", "email", "name"]);
  });
});

describe("admin security", () => {
  const config = { password: "unit-test-only-value", secret: "unit-test-only-secret-0123456789abcdef" };

  it("stays off without a long password and secret", () => {
    expect(adminConfig({})).toBeNull();
    expect(adminConfig({ ADMIN_PASSWORD: "short", ADMIN_SESSION_SECRET: config.secret })).toBeNull();
    expect(adminConfig({ ADMIN_PASSWORD: config.password, ADMIN_SESSION_SECRET: config.secret })).toEqual(config);
  });

  it("accepts only an unexpired, untampered session for the current password", () => {
    const now = 1_000_000;
    const session = createSession(config, now);
    expect(passwordMatches(config.password, config)).toBe(true);
    expect(passwordMatches("wrong", config)).toBe(false);
    expect(sessionIsValid(session, config, now)).toBe(true);
    expect(sessionIsValid(session, config, now + 9 * 3600 * 1000)).toBe(false);
    expect(sessionIsValid(`9${session}`, config, now)).toBe(false);
    expect(sessionIsValid(session, { ...config, password: "a-different-value" }, now)).toBe(false);
    expect(sessionIsValid(undefined, config, now)).toBe(false);
  });

  it("limits attempts per window", async () => {
    const at = (seconds: number) => new Date(Date.UTC(2026, 11, 2, 0, 0, seconds));
    for (let i = 0; i < 5; i++) expect(await allowAttempt(db, "k", 5, 60, at(i))).toBe(true);
    expect(await allowAttempt(db, "k", 5, 60, at(10))).toBe(false);
    expect(await allowAttempt(db, "other", 5, 60, at(10))).toBe(true);
    expect(await allowAttempt(db, "k", 5, 60, at(61))).toBe(true);
    await resetAttempts(db, "k");
    expect(await allowAttempt(db, "k", 1, 60, at(62))).toBe(true);
  });
});
