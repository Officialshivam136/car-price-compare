import { randomBytes } from "node:crypto";
import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import type { Db } from "../db/index.ts";
import { dealers, emailLog, quoteHistory, quoteLines, quotes, requests } from "../db/schema.ts";
import type { ValidDealer } from "./dealer-validation.ts";

// Everything here is admin-only data. Callers must check the admin session first.

export const listDealers = (db: Db) => db.select().from(dealers).orderBy(asc(dealers.city), asc(dealers.brand), asc(dealers.name));

export async function getDealer(db: Db, id: number) {
  const [dealer] = await db.select().from(dealers).where(eq(dealers.id, id));
  return dealer ?? null;
}

/** Adds a dealer, or edits one when `id` is given. Returns false if that name already exists for the brand in the city. */
export async function saveDealer(db: Db, input: ValidDealer, id?: number): Promise<boolean> {
  const sameName = and(eq(dealers.name, input.name), eq(dealers.city, input.city), eq(dealers.brand, input.brand));
  const [clash] = await db
    .select({ id: dealers.id })
    .from(dealers)
    .where(id === undefined ? sameName : and(sameName, ne(dealers.id, id)));
  if (clash) return false;
  if (id === undefined) await db.insert(dealers).values(input);
  else await db.update(dealers).set(input).where(eq(dealers.id, id));
  return true;
}

async function quotesWithEmail(db: Db, requestIds: number[]) {
  if (requestIds.length === 0) return [];
  return db
    .select({ quote: quotes, dealerName: dealers.name, emailStatus: emailLog.status, emailError: emailLog.error })
    .from(quotes)
    .innerJoin(dealers, eq(quotes.dealerId, dealers.id))
    .leftJoin(emailLog, and(eq(emailLog.quoteId, quotes.id), eq(emailLog.kind, "dealer_request")))
    .where(inArray(quotes.requestId, requestIds))
    .orderBy(asc(dealers.name));
}

export async function listAdminRequests(db: Db) {
  const rows = await db.select().from(requests).orderBy(desc(requests.id)).limit(200);
  const all = await quotesWithEmail(db, rows.map((r) => r.id));
  return rows.map((request) => ({ ...request, quotes: all.filter((q) => q.quote.requestId === request.id) }));
}

export async function getAdminRequest(db: Db, id: number) {
  const [request] = await db.select().from(requests).where(eq(requests.id, id));
  if (!request) return null;
  const rows = await quotesWithEmail(db, [id]);
  const ids = rows.map((r) => r.quote.id);
  const lines = ids.length
    ? await db.select().from(quoteLines).where(inArray(quoteLines.quoteId, ids)).orderBy(asc(quoteLines.id))
    : [];
  const buyerEmails = ids.length
    ? await db
        .select()
        .from(emailLog)
        .where(and(inArray(emailLog.quoteId, ids), eq(emailLog.kind, "buyer_quote")))
    : [];
  const history = ids.length
    ? await db.select().from(quoteHistory).where(inArray(quoteHistory.quoteId, ids)).orderBy(desc(quoteHistory.id))
    : [];
  return {
    request,
    quotes: rows.map((row) => ({
      ...row,
      history: history.filter((h) => h.quoteId === row.quote.id),
      lines: lines.filter((line) => line.quoteId === row.quote.id),
      buyerEmailStatus: buyerEmails.find((e) => e.quoteId === row.quote.id)?.status ?? null,
    })),
  };
}

/**
 * Asks a dealer to quote again. The submitted version is copied to history first, then the quote
 * returns to pending with a new link. Returns false if there was no submitted quote.
 */
export async function reopenQuote(db: Db, quoteId: number, reason: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const [old] = await tx
      .select()
      .from(quotes)
      .where(and(eq(quotes.id, quoteId), eq(quotes.status, "received")))
      .for("update");
    if (!old) return false;
    const lines = await tx.select().from(quoteLines).where(eq(quoteLines.quoteId, quoteId)).orderBy(asc(quoteLines.id));
    const { token: _token, ...kept } = old;
    await tx.insert(quoteHistory).values({
      quoteId,
      reason,
      chassisNumber: old.chassisNumber!,
      validityDate: old.validityDate!,
      totalPaise: old.totalPaise!,
      snapshot: { ...kept, lines },
      submittedAt: old.submittedAt,
    });
    await tx.delete(quoteLines).where(eq(quoteLines.quoteId, quoteId));
    // Clearing the log lets the dealer and buyer be emailed again for the new quote.
    await tx.delete(emailLog).where(eq(emailLog.quoteId, quoteId));
    await tx
      .update(quotes)
      .set({
        status: "pending",
        token: randomBytes(18).toString("base64url"),
        chassisNumber: null,
        manufacturingDate: null,
        stockLocation: null,
        deliveryDate: null,
        validityDate: null,
        totalPaise: null,
        bindingConfirmed: false,
        submittedAt: null,
        staleAt: null,
      })
      .where(eq(quotes.id, quoteId));
    return true;
  });
}

/** Permanently removes a buyer's request with its quotes, history and email records. */
export async function deleteRequest(db: Db, requestId: number) {
  await db.delete(requests).where(eq(requests.id, requestId));
}

/** Marks a submitted quote stale, or restores it. */
export async function setQuoteStale(db: Db, quoteId: number, stale: boolean) {
  await db
    .update(quotes)
    .set({ staleAt: stale ? new Date() : null })
    .where(and(eq(quotes.id, quoteId), eq(quotes.status, "received")));
}
