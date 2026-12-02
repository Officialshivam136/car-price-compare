import { formatDate, formatStockAge } from "../lib/dates.ts";
import { LINE_SPECS } from "../lib/lines.ts";
import { formatRupees } from "../lib/money.ts";
import type { Line } from "../lib/quote-validation.ts";

type Props = {
  quote: {
    chassisNumber: string | null;
    manufacturingDate: string | null;
    stockLocation: string | null;
    deliveryDate: string | null;
    validityDate: string | null;
    totalPaise: number | null;
    lines: Line[];
  };
  today: string;
};

const notStated = <span className="warn">Not stated</span>;

const stockAge = (quote: Props["quote"], today: string) =>
  quote.manufacturingDate &&
  `${formatStockAge(quote.manufacturingDate, today)} (made ${formatDate(quote.manufacturingDate)})`;

/** The facts about the car offered, as a compact grid for the comparison listings. */
export function SpecGrid({ quote, today }: Props) {
  return (
    <dl className="specs">
      <div><dt>Delivery date</dt><dd>{quote.deliveryDate ? formatDate(quote.deliveryDate) : notStated}</dd></div>
      <div><dt>Valid until</dt><dd>{quote.validityDate && formatDate(quote.validityDate)}</dd></div>
      <div><dt>Stock age</dt><dd>{stockAge(quote, today)}</dd></div>
      <div><dt>Stock location</dt><dd>{quote.stockLocation ?? notStated}</dd></div>
      <div className="chassis"><dt>Chassis number</dt><dd>{quote.chassisNumber}</dd></div>
    </dl>
  );
}

export function PriceBreakdown({ quote }: Pick<Props, "quote">) {
  const amounts = new Map(quote.lines.map((line) => [line.code, line.amountPaise]));
  return (
    <details>
      <summary>Price breakdown</summary>
      <table>
        <tbody>
          {LINE_SPECS.filter((spec) => amounts.has(spec.code) || spec.need !== "optional").map((spec) => (
            <tr key={spec.code}>
              <th scope="row">{spec.label}</th>
              <td className="amount">{amounts.has(spec.code) ? formatRupees(amounts.get(spec.code)!) : notStated}</td>
            </tr>
          ))}
          <tr>
            <th scope="row">All-in total</th>
            <td className="amount"><strong>{quote.totalPaise !== null && formatRupees(quote.totalPaise)}</strong></td>
          </tr>
        </tbody>
      </table>
    </details>
  );
}

/** Table form, used on the dealer and admin pages. */
export function QuoteDetails({ quote, today }: Props) {
  return (
    <>
      <table>
        <tbody>
          <tr><th scope="row">Chassis number</th><td>{quote.chassisNumber}</td></tr>
          <tr><th scope="row">Stock age</th><td>{stockAge(quote, today)}</td></tr>
          <tr><th scope="row">Stock location</th><td>{quote.stockLocation ?? notStated}</td></tr>
          <tr><th scope="row">Delivery date</th><td>{quote.deliveryDate ? formatDate(quote.deliveryDate) : notStated}</td></tr>
          <tr><th scope="row">Valid until</th><td>{quote.validityDate && formatDate(quote.validityDate)}</td></tr>
        </tbody>
      </table>
      <PriceBreakdown quote={quote} />
    </>
  );
}
