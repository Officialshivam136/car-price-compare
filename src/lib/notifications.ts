import { and, eq, inArray, isNotNull, lt, or } from "drizzle-orm";
import type { Db } from "../db/index.ts";
import { dealers, emailLog, quotes, requests } from "../db/schema.ts";
import { formatDate } from "./dates.ts";
import { appUrl, defaultMailer, type Mailer } from "./email.ts";
import { formatRupees } from "./money.ts";

type Kind = "dealer_request" | "buyer_quote";

const oneLine = (value: string) => value.replace(/\s+/g, " ").trim();

/**
 * Sends one email of a kind for a quote, at most once. A row that failed or was only logged can be
 * retried, as can one stuck in "sending". Never throws: a mail fault must not undo the buyer's or
 * dealer's action.
 */
async function sendOnce(db: Db, mailer: Mailer, kind: Kind, quoteId: number, to: string, subject: string, text: string) {
  const row = { recipient: to, subject, status: "sending" as const, error: null, updatedAt: new Date() };
  let [claim] = await db
    .insert(emailLog)
    .values({ kind, quoteId, ...row })
    .onConflictDoNothing()
    .returning({ id: emailLog.id });
  if (!claim) {
    const stuck = new Date(Date.now() - 5 * 60_000);
    [claim] = await db
      .update(emailLog)
      .set(row)
      .where(
        and(
          eq(emailLog.kind, kind),
          eq(emailLog.quoteId, quoteId),
          or(inArray(emailLog.status, ["failed", "logged"]), and(eq(emailLog.status, "sending"), lt(emailLog.updatedAt, stuck))),
        ),
      )
      .returning({ id: emailLog.id });
  }
  if (!claim) return;

  let outcome: { status: "sent" | "logged" | "failed"; error: string | null };
  try {
    // The log row's id stays the same on a retry, and is new after a quote is reopened.
    const idempotencyKey = `${kind}-${quoteId}-${claim.id}`;
    outcome = { status: await mailer({ to, subject, text, idempotencyKey }), error: null };
  } catch (error) {
    outcome = { status: "failed", error: error instanceof Error ? error.message.slice(0, 200) : "Unknown error" };
    console.error(`Email ${kind} for quote ${quoteId} failed: ${outcome.error}`);
  }
  await db.update(emailLog).set({ ...outcome, updatedAt: new Date() }).where(eq(emailLog.id, claim.id));
}

/** Only the car spec and the buyer's first name go to a dealer. */
async function dealerRows(db: Db, where: ReturnType<typeof eq>) {
  return db
    .select({
      quoteId: quotes.id,
      token: quotes.token,
      dealerName: dealers.name,
      to: dealers.email,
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
    .where(and(where, eq(quotes.status, "pending"), isNotNull(requests.confirmedAt)));
}

async function sendDealerEmails(
  db: Db,
  rows: Awaited<ReturnType<typeof dealerRows>>,
  mailer: Mailer,
  correction?: string,
) {
  for (const row of rows) {
    const subject = oneLine(
      `${correction ? "Corrected quote needed" : "Quote request"}: ${row.make} ${row.model} ${row.variant}, ${row.city}`,
    );
    const text = [
      `Hello ${row.dealerName},`,
      "",
      ...(correction ? [`Please send a corrected quote. Reason: ${oneLine(correction)}`, "Your earlier link no longer works.", ""] : []),
      `${row.buyerName.split(/\s+/)[0]} is asking for an on-road quote.`,
      "",
      `Brand: ${row.make}`,
      `Model: ${row.model}`,
      `Variant: ${row.variant}`,
      `Fuel: ${row.fuel}`,
      `Gearbox: ${row.transmission}`,
      `Colour: ${row.colour}`,
      `City: ${row.city}`,
      `Finance needed: ${row.financeNeeded ? "Yes" : "No"}`,
      `Exchange car: ${row.exchangeCar ?? "None"}`,
      "",
      "Fill in the quote form here. The link is for your dealership only:",
      `${appUrl()}/quote/${row.token}`,
    ].join("\n");
    await sendOnce(db, mailer, "dealer_request", row.quoteId, row.to, subject, text);
  }
}

export async function emailDealersForRequest(db: Db, requestId: number, mailer: Mailer = defaultMailer) {
  await sendDealerEmails(db, await dealerRows(db, eq(quotes.requestId, requestId)), mailer);
}

export async function emailDealerForQuote(db: Db, quoteId: number, mailer: Mailer = defaultMailer, correction?: string) {
  await sendDealerEmails(db, await dealerRows(db, eq(quotes.id, quoteId)), mailer, correction);
}

/**
 * Asks the buyer to confirm, and gives them their comparison link so it is not lost. Never throws.
 * Does nothing once confirmed.
 */
export async function emailBuyerConfirmation(db: Db, requestId: number, mailer: Mailer = defaultMailer) {
  const [request] = await db.select().from(requests).where(eq(requests.id, requestId));
  if (!request?.confirmToken || request.confirmedAt) return;

  const subject = oneLine(`Confirm your quote request: ${request.make} ${request.model} ${request.variant}`);
  const text = [
    "Someone, hopefully you, asked car dealers for a quote with this email address.",
    "",
    "Confirm to send the request to dealers (the link works for 7 days):",
    `${appUrl()}/confirm/${request.confirmToken}`,
    "",
    "Keep this link to see and compare your quotes:",
    `${appUrl()}/compare/${request.shareToken}`,
    "",
    "If this was not you, ignore this email. No dealer will be contacted.",
  ].join("\n");

  let status: "sent" | "logged" | "failed";
  try {
    // A new key each time: this is only called for the first send and a deliberate resend.
    status = await mailer({ to: request.buyerEmail, subject, text, idempotencyKey: `confirm-${requestId}-${Date.now()}` });
  } catch (error) {
    status = "failed";
    console.error(`Confirmation email for request ${requestId} failed: ${error instanceof Error ? error.message : error}`);
  }
  await db.update(requests).set({ confirmEmailStatus: status }).where(eq(requests.id, requestId));
}

/** Tells the buyer a quote has arrived. */
export async function emailBuyerAboutQuote(db: Db, quoteToken: string, mailer: Mailer = defaultMailer) {
  const [row] = await db
    .select({
      quoteId: quotes.id,
      totalPaise: quotes.totalPaise,
      validityDate: quotes.validityDate,
      dealerName: dealers.name,
      to: requests.buyerEmail,
      make: requests.make,
      model: requests.model,
      variant: requests.variant,
      shareToken: requests.shareToken,
    })
    .from(quotes)
    .innerJoin(dealers, eq(quotes.dealerId, dealers.id))
    .innerJoin(requests, eq(quotes.requestId, requests.id))
    .where(and(eq(quotes.token, quoteToken), eq(quotes.status, "received")));
  if (!row) return;

  const subject = oneLine(`New quote for your ${row.make} ${row.model} ${row.variant}`);
  const text = [
    `${row.dealerName} sent a quote.`,
    "",
    `All-in total: ${formatRupees(row.totalPaise!)}`,
    `Valid until: ${formatDate(row.validityDate!)}`,
    "",
    "Compare your quotes here:",
    `${appUrl()}/compare/${row.shareToken}`,
  ].join("\n");
  await sendOnce(db, mailer, "buyer_quote", row.quoteId, row.to, subject, text);
}
