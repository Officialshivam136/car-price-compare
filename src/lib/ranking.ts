import { LINE_SPECS } from "./lines.ts";

export type RankableQuote = {
  status: "pending" | "received";
  totalPaise: number | null;
  validityDate: string | null;
  deliveryDate: string | null;
  stockLocation: string | null;
  lines: { code: string }[];
  staleAt?: Date | null;
};

export type QuoteState = "not_sent" | "sent" | "received" | "expired" | "stale";

/** The status the admin sees for one dealer's quote. */
export function quoteState(
  quote: Pick<RankableQuote, "status" | "validityDate" | "staleAt">,
  emailStatus: string | null,
  today: string,
): QuoteState {
  if (quote.status === "received") {
    if (quote.staleAt) return "stale";
    return isExpired(quote, today) ? "expired" : "received";
  }
  return emailStatus === "sent" || emailStatus === "logged" ? "sent" : "not_sent";
}

/** A quote is valid through the end of its validity date. */
export function isExpired(quote: Pick<RankableQuote, "validityDate">, today: string): boolean {
  return quote.validityDate !== null && quote.validityDate < today;
}

export function missingFields(quote: RankableQuote): string[] {
  const present = new Set(quote.lines.map((line) => line.code));
  const missing = LINE_SPECS.filter((spec) => spec.need !== "optional" && !present.has(spec.code)).map((s) => s.label);
  if (!quote.deliveryDate) missing.push("Delivery date");
  if (!quote.stockLocation) missing.push("Stock location");
  return missing;
}

/** Only received quotes that are neither stale nor expired are ranked. The rest are listed apart. */
export function rankQuotes<T extends RankableQuote>(quotes: readonly T[], today: string) {
  const byTotal = (a: T, b: T) => (a.totalPaise ?? 0) - (b.totalPaise ?? 0);
  const submitted = quotes.filter((q) => q.status === "received");
  const received = submitted.filter((q) => !q.staleAt);
  return {
    stale: submitted.filter((q) => q.staleAt).sort(byTotal),
    ranked: received.filter((q) => !isExpired(q, today)).sort(byTotal),
    expired: received.filter((q) => isExpired(q, today)).sort(byTotal),
    pending: quotes.filter((q) => q.status === "pending"),
  };
}
