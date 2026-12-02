import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "../../../db/index.ts";
import { listTestLinks, listTestPriceLinks } from "../../../lib/service.ts";
import { testLinksEnabled } from "../../test-mode.ts";

export const dynamic = "force-dynamic";

// Phase 1 has no email, so this stands in for it.
export default async function TestLinksPage() {
  if (!testLinksEnabled()) notFound();
  const links = await listTestLinks(await getDb());
  const priceLinks = await listTestPriceLinks(await getDb());
  const byRequest = [...Map.groupBy(links, (link) => link.requestId).values()];

  return (
    <div className="narrow stack">
      <div>
        <h1>Test dealer links</h1>
        <p className="muted">Testing aid for fake dealers. It stands in for the request email until Phase 2.</p>
      </div>
      {byRequest.length === 0 && (
        <div className="card empty">
          <p>No requests yet.</p>
          <Link href="/" className="button">
            Create one
          </Link>
        </div>
      )}
      {byRequest.map((group) => (
        <section className="card" key={group[0].requestId}>
          <h2>
            {group[0].make} {group[0].model} {group[0].variant}
          </h2>
          <p className="muted">
            Request {group[0].requestId} · {group[0].city} ·{" "}
            <Link href={`/compare/${group[0].shareToken}`}>Open comparison</Link>
          </p>
          {!group[0].confirmedAt && (
            <p className="notice">
              Waiting for the buyer to confirm. <Link href={`/confirm/${group[0].confirmToken}`}>Confirm as the buyer</Link>
            </p>
          )}
          <ul className="rows">
            {group.map((link) => (
              <li key={link.quoteToken}>
                <Link href={`/quote/${link.quoteToken}`}>{link.dealerName}</Link>
                <span className={link.status === "received" ? "badge" : "badge warn"}>
                  {link.status === "received" ? "Quote received" : "Waiting"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <details className="card">
        <summary>Test dealers&rsquo; price list links</summary>
        <ul className="rows">
          {priceLinks.map((dealer) => (
            <li key={dealer.priceToken}>
              <Link href={`/dealer-prices/${dealer.priceToken}`}>{dealer.name}</Link>
              <span className="muted">{dealer.brand}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}
