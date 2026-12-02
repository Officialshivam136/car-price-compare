import Link from "next/link";
import { getDb } from "../../db/index.ts";
import { listAdminRequests } from "../../lib/admin.ts";
import { todayInIndia } from "../../lib/dates.ts";
import { quoteState } from "../../lib/ranking.ts";
import { requireAdmin } from "../server-auth.ts";
import { AdminBar } from "./admin-bar.tsx";
import { StateBadge } from "./state-badge.tsx";

export const dynamic = "force-dynamic";

export default async function AdminRequestsPage() {
  await requireAdmin();
  const requests = await listAdminRequests(await getDb());
  const today = todayInIndia();

  return (
    <div className="stack">
      <AdminBar />
      <h1>Requests</h1>
      {requests.length === 0 && <p className="card muted">No buyer requests yet.</p>}
      {requests.map((request) => {
        const waiting = request.quotes.filter((q) => q.quote.status === "pending").map((q) => q.dealerName);
        return (
          <section className="card" key={request.id}>
            <h2>
              <Link href={`/admin/requests/${request.id}`}>
                Request {request.id}: {request.make} {request.model} {request.variant}
              </Link>
            </h2>
            <p className="muted">
              {request.city} · {request.buyerName} · {todayInIndia(request.createdAt)}
            </p>
            <p className={waiting.length || !request.confirmedAt ? "warn" : "muted"}>
              {!request.confirmedAt
                ? "Waiting for the buyer to confirm by email."
                : waiting.length
                  ? `Not replied: ${waiting.join(", ")}`
                  : "Every dealer has replied."}
            </p>
            <ul className="rows">
              {request.quotes.map((row) => (
                <li key={row.quote.id}>
                  {row.dealerName}
                  <StateBadge state={quoteState(row.quote, row.emailStatus, today)} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
