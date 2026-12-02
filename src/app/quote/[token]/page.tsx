import { notFound } from "next/navigation";
import { getDb } from "../../../db/index.ts";
import { todayInIndia } from "../../../lib/dates.ts";
import { formatRupees } from "../../../lib/money.ts";
import { getDealerView } from "../../../lib/service.ts";
import { QuoteDetails } from "../../quote-details.tsx";
import { QuoteForm } from "./quote-form.tsx";

export const dynamic = "force-dynamic";

export default async function DealerQuotePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const view = await getDealerView(await getDb(), token);
  if (!view) notFound();
  const { quote } = view;

  return (
    <div className="split dealer">
      <div className="stack sticky">
        <div>
          <h1>{quote.status === "pending" ? "Send your quote" : "Your submitted quote"}</h1>
          <p className="muted">
            {view.dealerName} {view.dealerIsTest && <span className="badge warn">Test data</span>}
          </p>
        </div>
        <div className="card">
          <h2>Buyer request from {view.buyerFirstName}</h2>
          <table>
            <tbody>
              <tr><th scope="row">Brand</th><td>{view.make}</td></tr>
              <tr><th scope="row">Model</th><td>{view.model}</td></tr>
              <tr><th scope="row">Variant</th><td>{view.variant}</td></tr>
              <tr><th scope="row">Fuel</th><td>{view.fuel}</td></tr>
              <tr><th scope="row">Gearbox</th><td>{view.transmission}</td></tr>
              <tr><th scope="row">Colour</th><td>{view.colour}</td></tr>
              <tr><th scope="row">City</th><td>{view.city}</td></tr>
              <tr><th scope="row">Finance needed</th><td>{view.financeNeeded ? "Yes" : "No"}</td></tr>
              <tr><th scope="row">Exchange car</th><td>{view.exchangeCar ?? "None"}</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      {quote.status === "pending" ? (
        <QuoteForm token={token} today={todayInIndia()} />
      ) : (
        <div className="card">
          <span className="badge solid">Submitted</span>
          <p className="price">{formatRupees(quote.totalPaise ?? 0)}</p>
          <p className="muted">This price is binding until the validity date and cannot be edited here.</p>
          {quote.staleAt && <p className="notice">This quote has been marked stale and is no longer ranked.</p>}
          <QuoteDetails quote={{ ...quote, lines: view.lines }} today={todayInIndia()} />
        </div>
      )}
    </div>
  );
}
