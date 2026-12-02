import { notFound } from "next/navigation";
import { getDb } from "../../../db/index.ts";
import { todayInIndia } from "../../../lib/dates.ts";
import { formatRupees } from "../../../lib/money.ts";
import { missingFields, rankQuotes } from "../../../lib/ranking.ts";
import { getComparison } from "../../../lib/service.ts";
import { PriceBreakdown, SpecGrid } from "../../quote-details.tsx";
import { ShareLink } from "./share-link.tsx";
import { SideBySide } from "./side-by-side.tsx";

export const dynamic = "force-dynamic";

export default async function ComparePage({ params }: { params: Promise<{ shareToken: string }> }) {
  const { shareToken } = await params;
  const comparison = await getComparison(await getDb(), shareToken);
  if (!comparison) notFound();

  const { request, quotes } = comparison;
  const today = todayInIndia();
  const { ranked, expired, stale, pending } = rankQuotes(quotes, today);
  const replied = ranked.length + expired.length + stale.length;
  const lowest = ranked[0]?.totalPaise ?? 0;
  const highest = ranked.at(-1)?.totalPaise ?? 0;

  const listing = (quote: (typeof quotes)[number], rank: number | null, unranked = "Expired") => {
    const missing = missingFields(quote);
    const extra = (quote.totalPaise ?? 0) - lowest;
    return (
      <li
        key={quote.id}
        className={`card listing${rank === null ? " expired" : rank === 0 ? " winner" : ""}`}
        data-testid="quote"
      >
        <div className="listing-main">
          <div>
            <h3>{quote.dealerName}</h3>
            {quote.dealerAuthorised && <span className="muted">Authorised dealer</span>}
          </div>
          {missing.length > 0 && (
            <p className="notice">Missing: {missing.join(", ")}. This total may not be comparable with the others.</p>
          )}
          <SpecGrid quote={quote} today={today} />
          <PriceBreakdown quote={quote} />
        </div>
        <div className="listing-price">
          <span className={rank === null ? "badge warn" : rank === 0 ? "badge solid" : "badge"}>
            {rank === null ? unranked : rank === 0 ? "1 · Lowest total" : `${rank + 1}`}
          </span>
          <p className="price-label">All-in, on road</p>
          <p className="price">{formatRupees(quote.totalPaise ?? 0)}</p>
          {rank === 0 && ranked.length > 1 && highest > lowest && (
            <p className="delta">{formatRupees(highest - lowest)} below the highest quote</p>
          )}
          {rank !== null && rank > 0 && (
            <p className="delta">{extra === 0 ? "Same total as the lowest" : `${formatRupees(extra)} more than the lowest`}</p>
          )}
        </div>
      </li>
    );
  };

  return (
    <>
      <div className="compare-head">
        <div>
          <h1>
            {request.make} {request.model} {request.variant}
          </h1>
          <p className="kicker">
            {[request.fuel, request.transmission, request.colour, request.city].filter(Boolean).join(" · ")}
          </p>
        </div>
        <ShareLink />
      </div>
      <dl className="facts">
        <div>
          <dt>Replies</dt>
          <dd>
            {replied} of {quotes.length} dealers have replied
          </dd>
        </div>
        {ranked.length > 0 && (
          <div>
            <dt>Lowest all-in total</dt>
            <dd>{formatRupees(lowest)}</dd>
          </div>
        )}
      </dl>

      {!request.confirmedAt && (
        <p className="notice section" role="status">
          Check your email and confirm this request. Dealers are not contacted until you do. The email also keeps the link
          to this page; save it now in case the message does not arrive.
        </p>
      )}

      <section className="section">
        <h2>Ranked by all-in total</h2>
        {ranked.length === 0 ? (
          <div className="card empty muted">
            <p>No valid quotes yet. Reload this page to check for new ones.</p>
          </div>
        ) : (
          <ol className="listings">{ranked.map((quote, i) => listing(quote, i))}</ol>
        )}
      </section>

      {ranked.length > 1 && (
        <section className="section">
          <details>
            <summary>Compare every charge side by side</summary>
            <p className="muted">The lowest amount on each line is in bold. Scroll the table sideways if a dealer is cut off.</p>
            <SideBySide quotes={ranked} />
          </details>
        </section>
      )}

      {expired.length > 0 && (
        <section className="section">
          <h2>Expired</h2>
          <p className="muted">These prices no longer hold and are not ranked.</p>
          <ul className="listings">{expired.map((quote) => listing(quote, null))}</ul>
        </section>
      )}

      {stale.length > 0 && (
        <section className="section">
          <h2>No longer available</h2>
          <p className="muted">These quotes were marked out of date and are not ranked.</p>
          <ul className="listings">{stale.map((quote) => listing(quote, null, "Stale"))}</ul>
        </section>
      )}

      {request.confirmedAt && pending.length > 0 && (
        <section className="section">
          <h2>Waiting for a reply</h2>
          <ul className="chips">
            {pending.map((quote) => (
              <li key={quote.id}>{quote.dealerName}</li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
