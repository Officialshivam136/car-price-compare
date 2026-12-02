import Link from "next/link";
import { getDb } from "../../../db/index.ts";
import { listDealers } from "../../../lib/admin.ts";
import { requireAdmin } from "../../server-auth.ts";
import { AdminBar } from "../admin-bar.tsx";
import { DealerForm } from "./dealer-form.tsx";

export const dynamic = "force-dynamic";

export default async function DealersPage() {
  await requireAdmin();
  const dealers = await listDealers(await getDb());
  const byCity = Map.groupBy(dealers, (dealer) => dealer.city);

  return (
    <div className="stack">
      <AdminBar />
      <h1>Dealers</h1>
      {[...byCity].map(([city, group]) => (
        <section className="card" key={city}>
          <h2>{city}</h2>
          <ul className="rows">
            {group.map((dealer) => (
              <li key={dealer.id}>
                <span>
                  <Link href={`/admin/dealers/${dealer.id}`}>{dealer.name}</Link>
                  <br />
                  <span className="muted">
                    {dealer.brand} · {dealer.email}
                  </span>
                </span>
                <span>
                  {dealer.isTest && <span className="badge warn">Test</span>}{" "}
                  <span className="badge">{dealer.authorised ? "Authorised" : "Not authorised"}</span>{" "}
                  {!dealer.active && <span className="badge warn">Inactive</span>}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {/* Keyed on the count so the form empties after a dealer is added. */}
      <DealerForm key={dealers.length} cities={[...byCity.keys()]} />
    </div>
  );
}
