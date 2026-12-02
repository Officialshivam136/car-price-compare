import { notFound } from "next/navigation";
import { getDb } from "../../../db/index.ts";
import { CATALOGUE } from "../../../lib/catalogue.ts";
import { todayInIndia, formatDate } from "../../../lib/dates.ts";
import { formatRupees } from "../../../lib/money.ts";
import { getDealerPriceList } from "../../../lib/prices.ts";
import { removePriceAction } from "./actions.ts";
import { AddPriceForm, UpdatePriceForm } from "./price-forms.tsx";

export const dynamic = "force-dynamic";

export default async function DealerPriceListPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const list = await getDealerPriceList(await getDb(), token);
  if (!list) notFound();
  const { dealer, prices } = list;

  return (
    <div className="stack">
      <div>
        <h1>Your price list</h1>
        <p className="kicker">
          {dealer.brand} · {dealer.city}
        </p>
        <p className="muted">
          {dealer.name} {dealer.isTest && <span className="badge warn">Dummy prices</span>}
        </p>
        <p>
          Buyers see these as indicative ex-showroom prices. Changing them does not change any quote you have already
          submitted. This link is private to your dealership.
        </p>
      </div>

      {prices.length === 0 && <p className="card muted">No prices listed yet.</p>}
      <ul className="quotes">
        {prices.map((price) => (
          <li className="card" key={price.id} data-testid="price">
            <h2>{price.model}</h2>
            <p>
              {price.variant} · {price.fuel} · {price.transmission}
            </p>
            <p className="price">{formatRupees(price.exShowroomPaise)}</p>
            <p className="muted">Updated {formatDate(todayInIndia(price.updatedAt))}</p>
            <UpdatePriceForm
              key={price.exShowroomPaise}
              token={token}
              priceId={price.id}
              current={String(price.exShowroomPaise / 100)}
            />
            <form action={removePriceAction.bind(null, token, price.id)}>
              <button type="submit" className="secondary">
                Remove
              </button>
            </form>
          </li>
        ))}
      </ul>

      {/* Keyed on the count so the form empties after a new price is added. */}
      <AddPriceForm key={prices.length} token={token} brand={dealer.brand} models={CATALOGUE[dealer.brand] ?? []} />
    </div>
  );
}
