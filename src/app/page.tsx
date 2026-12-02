import { getDb } from "../db/index.ts";
import { listAvailability } from "../lib/service.ts";
import { RequestForm } from "./request-form.tsx";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const availability = await listAvailability(await getDb());
  return (
    <>
      <h1>On-road quotes</h1>
      <p className="kicker">Itemised and comparable</p>

      <div className="feature">
        <div className="picture">
          <span className="tag">Your next car</span>
          <div className="picture-words" aria-hidden="true">
            <strong>One car.</strong>
            Every dealer.
            <br />
            All-in price.
          </div>
          <div className="picture-photo" aria-hidden="true" />
        </div>
        <div className="panel">
          <span className="panel-tab">How it works</span>
          <ol>
            <li>
              <strong>Tell us the car</strong>
              <span>Brand, model, variant, colour and your city.</span>
            </li>
            <li>
              <strong>Dealers quote</strong>
              <span>Each for a specific car in stock, line by line.</span>
            </li>
            <li>
              <strong>Compare</strong>
              <span>Ranked by all-in total, with anything missing pointed out.</span>
            </li>
          </ol>
        </div>
      </div>

      <section className="block">
        <h2>Request quotes</h2>
        <p className="kicker">New cars, all major brands</p>
        {Object.keys(availability).length > 0 ? (
          <RequestForm availability={availability} />
        ) : (
          <p className="card">No dealers are taking requests yet. Please check back later.</p>
        )}
      </section>

      <section className="block">
        <h2>What every quote shows</h2>
        <ul className="why">
          <li>
            <strong>Named chassis</strong>
            <span>The price is for one specific car, with its manufacturing date, so you know how old the stock is.</span>
          </li>
          <li>
            <strong>Every charge</strong>
            <span>Ex-showroom, road tax, insurance and the rest on separate lines that must add up to the total.</span>
          </li>
          <li>
            <strong>A holding date</strong>
            <span>The dealer confirms the price is binding until the date shown. After that it is marked expired.</span>
          </li>
        </ul>
      </section>
    </>
  );
}
