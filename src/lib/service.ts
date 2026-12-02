import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, inArray, isNotNull, isNull, gt } from "drizzle-orm";
import type { Db } from "../db/index.ts";
import { dealers, quoteLines, quotes, requests } from "../db/schema.ts";
import type { ValidQuote } from "./quote-validation.ts";
import type { ValidRequest } from "./request-validation.ts";

const newToken = () => randomBytes(18).toString("base64url");

export async function listAvailability(db: Db): Promise<Record<string, string[]>> {
  const rows = await db
    .selectDistinct({ brand: dealers.brand, city: dealers.city })
    .from(dealers)
    .where(eq(dealers.active, true))
    .orderBy(asc(dealers.city));
  const byBrand: Record<string, string[]> = {};
  for (const row of rows) (byBrand[row.brand] ??= []).push(row.city);
  return byBrand;
}

export const CONFIRM_DAYS = 7;

/**
 * Creates the request and one pending quote for every active dealer of that brand in its city. Nothing reaches a
 * dealer until the buyer confirms with `confirmToken`. The caller must have taken consent.
 */
export async function createRequest(db: Db, input: ValidRequest) {
  const shareToken = newToken();
  const confirmToken = newToken();
  const id = await db.transaction(async (tx) => {
    const cityDealers = await tx
      .select({ id: dealers.id })
      .from(dealers)
      .where(and(eq(dealers.city, input.city), eq(dealers.brand, input.make), eq(dealers.active, true)));
    if (cityDealers.length === 0) throw new Error(`No ${input.make} dealers in ${input.city}`);
    const [request] = await tx
      .insert(requests)
      .values({ ...input, shareToken, confirmToken, consentAt: new Date() })
      .returning({ id: requests.id });
    await tx
      .insert(quotes)
      .values(cityDealers.map((dealer) => ({ requestId: request.id, dealerId: dealer.id, token: newToken() })));
    return request.id;
  });
  return { id, shareToken, confirmToken };
}

/** What the confirmation page needs. `expired` links can no longer confirm. */
export async function getConfirmation(db: Db, confirmToken: string, now: Date = new Date()) {
  const [row] = await db
    .select({
      id: requests.id,
      shareToken: requests.shareToken,
      make: requests.make,
      model: requests.model,
      variant: requests.variant,
      fuel: requests.fuel,
      transmission: requests.transmission,
      colour: requests.colour,
      city: requests.city,
      createdAt: requests.createdAt,
      confirmedAt: requests.confirmedAt,
    })
    .from(requests)
    .where(eq(requests.confirmToken, confirmToken));
  if (!row) return null;
  return { ...row, expired: !row.confirmedAt && now.getTime() - row.createdAt.getTime() > CONFIRM_DAYS * 86_400_000 };
}

/** Confirms once. Returns the request id the first time, so dealers are emailed only then. */
export async function confirmRequest(db: Db, confirmToken: string, now: Date = new Date()) {
  const oldest = new Date(now.getTime() - CONFIRM_DAYS * 86_400_000);
  const [row] = await db
    .update(requests)
    .set({ confirmedAt: now })
    .where(and(eq(requests.confirmToken, confirmToken), isNull(requests.confirmedAt), gt(requests.createdAt, oldest)))
    .returning({ id: requests.id });
  return row?.id ?? null;
}

/**
 * What a dealer may see for their token. Only the car spec and the buyer's first name are selected,
 * so phone and email never reach the dealer page.
 */
export async function getDealerView(db: Db, token: string) {
  const [row] = await db
    .select({
      quote: quotes,
      dealerName: dealers.name,
      dealerIsTest: dealers.isTest,
      make: requests.make,
      model: requests.model,
      variant: requests.variant,
      fuel: requests.fuel,
      transmission: requests.transmission,
      colour: requests.colour,
      city: requests.city,
      financeNeeded: requests.financeNeeded,
      exchangeCar: requests.exchangeCar,
      buyerName: requests.buyerName,
    })
    .from(quotes)
    .innerJoin(dealers, eq(quotes.dealerId, dealers.id))
    .innerJoin(requests, eq(quotes.requestId, requests.id))
    .where(and(eq(quotes.token, token), isNotNull(requests.confirmedAt)));
  if (!row) return null;
  const { buyerName, ...rest } = row;
  const lines = await db.select().from(quoteLines).where(eq(quoteLines.quoteId, row.quote.id)).orderBy(asc(quoteLines.id));
  return { ...rest, buyerFirstName: buyerName.split(/\s+/)[0], lines };
}

/** A submitted quote is binding, so only a pending quote can be filled in, and only once. */
export async function submitQuote(db: Db, token: string, quote: ValidQuote): Promise<boolean> {
  const { lines, ...fields } = quote;
  return db.transaction(async (tx) => {
    const [updated] = await tx
      .update(quotes)
      .set({ ...fields, status: "received", bindingConfirmed: true, submittedAt: new Date() })
      .where(
        and(
          eq(quotes.token, token),
          eq(quotes.status, "pending"),
          inArray(quotes.requestId, tx.select({ id: requests.id }).from(requests).where(isNotNull(requests.confirmedAt))),
        ),
      )
      .returning({ id: quotes.id });
    if (!updated) return false;
    await tx.insert(quoteLines).values(lines.map((line) => ({ ...line, quoteId: updated.id })));
    return true;
  });
}

/** Data behind the shareable comparison page. Deliberately excludes buyer contact details. */
export async function getComparison(db: Db, shareToken: string) {
  const [request] = await db
    .select({
      id: requests.id,
      make: requests.make,
      model: requests.model,
      variant: requests.variant,
      fuel: requests.fuel,
      transmission: requests.transmission,
      colour: requests.colour,
      city: requests.city,
      confirmedAt: requests.confirmedAt,
    })
    .from(requests)
    .where(eq(requests.shareToken, shareToken));
  if (!request) return null;

  const rows = await db
    .select({ quote: quotes, dealerName: dealers.name, dealerIsTest: dealers.isTest, dealerAuthorised: dealers.authorised })
    .from(quotes)
    .innerJoin(dealers, eq(quotes.dealerId, dealers.id))
    .where(eq(quotes.requestId, request.id))
    .orderBy(asc(dealers.name));
  const lines = rows.length
    ? await db
        .select()
        .from(quoteLines)
        .where(inArray(quoteLines.quoteId, rows.map((r) => r.quote.id)))
        .orderBy(asc(quoteLines.id))
    : [];

  return {
    request,
    // The dealer's quote token is not returned: holding it would let a buyer submit as the dealer.
    quotes: rows.map(({ quote: { token: _token, ...quote }, ...dealer }) => ({
      ...quote,
      ...dealer,
      lines: lines.filter((line) => line.quoteId === quote.id),
    })),
  };
}

/** Phase 1 testing aid: dealer links for TEST dealers only. */
export async function listTestLinks(db: Db) {
  return db
    .select({
      requestId: requests.id,
      make: requests.make,
      model: requests.model,
      variant: requests.variant,
      fuel: requests.fuel,
      transmission: requests.transmission,
      city: requests.city,
      shareToken: requests.shareToken,
      confirmToken: requests.confirmToken,
      confirmedAt: requests.confirmedAt,
      dealerName: dealers.name,
      quoteToken: quotes.token,
      status: quotes.status,
    })
    .from(quotes)
    .innerJoin(dealers, eq(quotes.dealerId, dealers.id))
    .innerJoin(requests, eq(quotes.requestId, requests.id))
    .where(eq(dealers.isTest, true))
    .orderBy(desc(requests.id), asc(dealers.name))
    .limit(100);
}

/** Testing aid: price list links of TEST dealers only. */
export async function listTestPriceLinks(db: Db) {
  return db
    .select({ name: dealers.name, brand: dealers.brand, priceToken: dealers.priceToken })
    .from(dealers)
    .where(and(eq(dealers.isTest, true), isNotNull(dealers.priceToken)))
    .orderBy(asc(dealers.brand), asc(dealers.name));
}
