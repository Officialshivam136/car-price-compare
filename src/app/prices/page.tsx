import Link from "next/link";
import { getDb } from "../../db/index.ts";
import { BRANDS } from "../../lib/catalogue.ts";
import { formatDate, todayInIndia } from "../../lib/dates.ts";
import { formatRupees } from "../../lib/money.ts";
import { listPublicPrices } from "../../lib/prices.ts";
import { listAvailability } from "../../lib/service.ts";
import { testLinksEnabled } from "../test-mode.ts";

export const dynamic = "force-dynamic";

type Search = { brand?: string | string[]; city?: string | string[] };

export default async function PricesPage({ searchParams }: { searchParams: Promise<Search> }) {
  const search = await searchParams;
  const db = await getDb();
  const availability = await listAvailability(db);
  const brands = BRANDS.filter((name) => availability[name]);
  const cities = [...new Set(Object.values(availability).flat())].sort();
  const brand = brands.find((name) => name === search.brand) ?? brands[0];
  const city = cities.find((name) => name === search.city);

  const rows = brand ? await listPublicPrices(db, { brand, city, includeTest: testLinksEnabled() }) : [];
  const cars = [...Map.groupBy(rows, (r) => [r.model, r.variant, r.fuel, r.transmission].join(" · ")).entries()];

  return (
    <div className="stack">
      <div>
        <h1>Dealer prices</h1>
        <p className="kicker">Indicative ex-showroom</p>
        <p>
          Prices dealers have listed. They leave out road tax, insurance and other charges, and are not binding.{" "}
          <Link href="/">Request a quote</Link> for the all-in price of a specific car.
        </p>
        {rows.some((r) => r.isTest) && (
          <p className="notice">Dummy data: prices from TEST DATA dealers are made up for testing.</p>
        )}
      </div>

      <form className="card pair" method="get">
        <div className="field">
          <label htmlFor="brand">Brand</label>
          <select id="brand" name="brand" defaultValue={brand} key={brand}>
            {brands.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="city">City</label>
          <select id="city" name="city" defaultValue={city ?? ""} key={city ?? ""}>
            <option value="">All cities</option>
            {cities.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
        </div>
        <button type="submit">Show prices</button>
      </form>

      {cars.length === 0 && <p className="card muted">No dealer has listed prices for this choice yet.</p>}
      <ul className="quotes">
        {cars.map(([car, offers]) => (
          <li className="card" key={car} data-testid="car-price">
            <h2>{offers[0].model}</h2>
            <p>
              {offers[0].variant} · {offers[0].fuel} · {offers[0].transmission}
            </p>
            <table>
              <tbody>
                {offers.map((offer) => (
                  <tr key={offer.id}>
                    <th scope="row">
                      {offer.dealerName}
                      <br />
                      <small>
                        {offer.city} · updated {formatDate(todayInIndia(offer.updatedAt))}
                      </small>
                    </th>
                    <td className="amount">
                      <strong>{formatRupees(offer.exShowroomPaise)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </li>
        ))}
      </ul>
    </div>
  );
}
