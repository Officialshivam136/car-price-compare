import { LINE_SPECS } from "../../../lib/lines.ts";
import { formatRupees } from "../../../lib/money.ts";
import type { Line } from "../../../lib/quote-validation.ts";

type Column = { id: number; dealerName: string; totalPaise: number | null; lines: Line[] };

/** Line-by-line view of the ranked quotes, in rank order. The lowest stated amount in a row is bold. */
export function SideBySide({ quotes }: { quotes: Column[] }) {
  const columns = quotes.map((quote) => new Map(quote.lines.map((line) => [line.code, line.amountPaise])));
  const specs = LINE_SPECS.filter((spec) => spec.need !== "optional" || columns.some((c) => c.has(spec.code)));

  return (
    <div className="card scroll">
      <table className="matrix">
        <thead>
          <tr>
            <th scope="col">Charge</th>
            {quotes.map((quote) => (
              <th scope="col" key={quote.id}>
                {quote.dealerName}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {specs.map((spec) => {
            const stated = columns.flatMap((c) => (c.has(spec.code) ? [c.get(spec.code)!] : []));
            const lowest = new Set(stated).size > 1 ? Math.min(...stated) : null;
            return (
              <tr key={spec.code}>
                <th scope="row">{spec.label}</th>
                {columns.map((column, i) => {
                  const amount = column.get(spec.code);
                  return (
                    <td key={quotes[i].id} className={amount !== undefined && amount === lowest ? "best" : undefined}>
                      {amount !== undefined ? (
                        formatRupees(amount)
                      ) : spec.need === "optional" ? (
                        <span className="muted">—</span>
                      ) : (
                        <span className="warn">Not stated</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          <tr>
            <th scope="row">All-in total</th>
            {quotes.map((quote) => (
              <td key={quote.id}>{formatRupees(quote.totalPaise ?? 0)}</td>
            ))}
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
