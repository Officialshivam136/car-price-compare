"use client";

import { useActionState, useState } from "react";
import { LINE_SPECS } from "../../../lib/lines.ts";
import { formatRupees, parseRupees } from "../../../lib/money.ts";
import { submitQuoteAction } from "../../actions.ts";
import { ErrorSummary, Field, FieldError, keepValues } from "../../form-parts.tsx";

export function QuoteForm({ token, today }: { token: string; today: string }) {
  const [{ errors }, action, pending] = useActionState(submitQuoteAction.bind(null, token), { errors: {} });
  const [amounts, setAmounts] = useState<Record<string, string>>({});

  const runningTotal = LINE_SPECS.reduce((sum, spec) => {
    const paise = parseRupees(amounts[spec.code] ?? "") ?? 0;
    return spec.isDiscount ? sum - paise : sum + paise;
  }, 0);
  const tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

  return (
    <form action={action} onSubmit={keepValues(action)} noValidate>
      <fieldset className="card pair">
        <legend>The car in stock</legend>
        <div className="wide">
          <Field name="chassisNumber" label="Chassis number" autoCapitalize="characters" errors={errors} />
        </div>
        <Field name="manufacturingDate" label="Manufacturing date" type="date" max={today} errors={errors} />
        <Field name="stockLocation" label="Stock location" errors={errors} />
        <Field name="deliveryDate" label="Delivery date" type="date" min={today} errors={errors} />
        <Field name="validityDate" label="Price valid until" type="date" min={tomorrow} errors={errors} />
      </fieldset>

      <fieldset className="card pair">
        <legend>Itemised price</legend>
        <p className="hint">Enter 0 for a charge that does not apply. A blank line is shown to the buyer as not stated.</p>
        {LINE_SPECS.map((spec) => (
          <Field
            key={spec.code}
            name={`line_${spec.code}`}
            label={spec.label}
            inputMode="decimal"
            rupees
            onChange={(e) => setAmounts((current) => ({ ...current, [spec.code]: e.target.value }))}
            errors={errors}
          />
        ))}
      </fieldset>

      <p className="totalbar" aria-live="polite">
        Lines add up to <strong>{formatRupees(runningTotal)}</strong>
      </p>

      <fieldset className="card">
        <legend>Confirm and submit</legend>
        <Field name="total" label="All-in total" inputMode="decimal" rupees errors={errors} />
        <label className="choice">
          <input type="checkbox" name="binding" />
          <span>I confirm this on-road price is binding for this chassis until the validity date.</span>
        </label>
        <FieldError name="binding" errors={errors} />
        <ErrorSummary errors={errors} />
        <button type="submit" disabled={pending}>
          {pending ? "Submitting…" : "Submit binding quote"}
        </button>
      </fieldset>
    </form>
  );
}
