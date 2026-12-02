import Link from "next/link";
import { notFound } from "next/navigation";
import { getDb } from "../../../../db/index.ts";
import { getAdminRequest } from "../../../../lib/admin.ts";
import { formatDate, todayInIndia } from "../../../../lib/dates.ts";
import { formatRupees } from "../../../../lib/money.ts";
import { quoteState } from "../../../../lib/ranking.ts";
import { QuoteDetails } from "../../../quote-details.tsx";
import { requireAdmin } from "../../../server-auth.ts";
import {
  confirmForBuyerAction,
  deleteRequestAction,
  reopenQuoteAction,
  resendConfirmationAction,
  resendDealerEmailAction,
  setStaleAction,
} from "../../actions.ts";
import { AdminBar } from "../../admin-bar.tsx";
import { StateBadge } from "../../state-badge.tsx";

export const dynamic = "force-dynamic";

const EMAIL_TEXT: Record<string, string> = {
  sending: "sending",
  sent: "delivered to the provider",
  logged: "recorded only, not delivered",
  failed: "failed",
};

export default async function AdminRequestPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const id = Number((await params).id);
  const data = Number.isInteger(id) && id > 0 && id < 2 ** 31 ? await getAdminRequest(await getDb(), id) : null;
  if (!data) notFound();
  const { request, quotes } = data;
  const today = todayInIndia();

  return (
    <div className="stack">
      <AdminBar />
      <h1>
        Request {request.id}: {request.make} {request.model} {request.variant}
      </h1>
      <div className="card">
        <table>
          <tbody>
            <tr><th scope="row">Fuel</th><td>{request.fuel}</td></tr>
            <tr><th scope="row">Gearbox</th><td>{request.transmission}</td></tr>
            <tr><th scope="row">Colour</th><td>{request.colour}</td></tr>
            <tr><th scope="row">City</th><td>{request.city}</td></tr>
            <tr><th scope="row">Finance needed</th><td>{request.financeNeeded ? "Yes" : "No"}</td></tr>
            <tr><th scope="row">Exchange car</th><td>{request.exchangeCar ?? "None"}</td></tr>
            <tr><th scope="row">Buyer</th><td>{request.buyerName}</td></tr>
            <tr><th scope="row">Phone</th><td>{request.buyerPhone}</td></tr>
            <tr><th scope="row">Email</th><td>{request.buyerEmail}</td></tr>
          </tbody>
        </table>
        <p>
          <Link href={`/compare/${request.shareToken}`}>Open the buyer&rsquo;s comparison page</Link>
        </p>
      </div>

      {!request.confirmedAt && (
        <div className="card stack">
          <p className="notice">
            The buyer has not confirmed, so no dealer has been contacted. Confirmation email:{" "}
            {request.confirmEmailStatus ? EMAIL_TEXT[request.confirmEmailStatus] : "not sent"}.
          </p>
          <form action={resendConfirmationAction.bind(null, request.id)}>
            <button type="submit" className="secondary">
              Send confirmation email again
            </button>
          </form>
          <form action={confirmForBuyerAction.bind(null, request.id)}>
            <p className="muted">Only after checking with the buyer yourself, for example by phone:</p>
            <button type="submit">Confirm for the buyer</button>
          </form>
        </div>
      )}

      <ul className="quotes">
        {quotes.map(({ quote, dealerName, emailStatus, emailError, buyerEmailStatus, lines, history }) => {
          const state = quoteState(quote, emailStatus, today);
          return (
            <li className="card" key={quote.id} data-testid="admin-quote">
              <StateBadge state={state} />
              <h2>{dealerName}</h2>
              <p className="muted">
                Request email: {emailStatus ? EMAIL_TEXT[emailStatus] : "not sent"}
                {emailError && ` (${emailError})`}
              </p>
              {quote.status === "pending" ? (
                request.confirmedAt && (
                <>
                  <Link href={`/quote/${quote.token}`}>Dealer&rsquo;s quote link</Link>
                  {emailStatus !== "sent" && (
                    <form action={resendDealerEmailAction.bind(null, request.id, quote.id)}>
                      <button type="submit" className="secondary">
                        Send email again
                      </button>
                    </form>
                  )}
                </>
                )
              ) : (
                <>
                  <p className="price">{formatRupees(quote.totalPaise ?? 0)}</p>
                  <p className="muted">
                    Submitted {quote.submittedAt && todayInIndia(quote.submittedAt)} · buyer email:{" "}
                    {buyerEmailStatus ? EMAIL_TEXT[buyerEmailStatus] : "not sent"}
                  </p>
                  <QuoteDetails quote={{ ...quote, lines }} today={today} />
                  <form action={setStaleAction.bind(null, request.id, quote.id, !quote.staleAt)}>
                    <button type="submit" className="secondary">
                      {quote.staleAt ? "Restore to ranking" : "Mark as stale"}
                    </button>
                  </form>
                  <form action={reopenQuoteAction.bind(null, request.id, quote.id)}>
                    <div className="field">
                      <label htmlFor={`reason-${quote.id}`}>What needs correcting</label>
                      <input id={`reason-${quote.id}`} name="reason" type="text" maxLength={200} required />
                    </div>
                    <button type="submit" className="secondary">
                      Ask for a new quote
                    </button>
                  </form>
                </>
              )}
              {history.length > 0 && (
                <details>
                  <summary>Earlier versions ({history.length})</summary>
                  {history.map((old) => (
                    <p key={old.id}>
                      {formatRupees(old.totalPaise)} · chassis {old.chassisNumber} · valid until {formatDate(old.validityDate)}
                      <br />
                      <span className="muted">
                        Replaced {todayInIndia(old.replacedAt)}: {old.reason}
                      </span>
                    </p>
                  ))}
                </details>
              )}
            </li>
          );
        })}
      </ul>

      <details className="card">
        <summary>Delete this buyer&rsquo;s data</summary>
        <form action={deleteRequestAction.bind(null, request.id)}>
          <p>Removes the request, every quote on it and their records. This cannot be undone.</p>
          <label className="choice">
            <input type="checkbox" name="sure" required /> Yes, delete permanently
          </label>
          <button type="submit">Delete request</button>
        </form>
      </details>
    </div>
  );
}
