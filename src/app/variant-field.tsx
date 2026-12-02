"use client";

import { useState } from "react";
import type { Errors } from "../lib/quote-validation.ts";
import { VARIANTS } from "../lib/variants.ts";
import { Field, FieldError } from "./form-parts.tsx";

const OTHER = "__other";

/** A list of trims when we have one, otherwise (or for "Other") a text box. Both submit `variant`. */
export function VariantField({ make, model, errors }: { make: string; model: string; errors: Errors }) {
  const trims = VARIANTS[make]?.[model];
  const [choice, setChoice] = useState("");

  if (!trims || choice === OTHER) {
    return (
      <div className="field">
        <Field name="variant" label="Variant" errors={errors} />
        {trims && (
          <button type="button" className="textlink" onClick={() => setChoice("")}>
            Back to the list
          </button>
        )}
      </div>
    );
  }
  return (
    <div className="field">
      <label htmlFor="variant">Variant</label>
      <select id="variant" name="variant" value={choice} onChange={(e) => setChoice(e.target.value)}>
        <option value="" disabled>
          Choose a variant
        </option>
        {trims.map((trim) => (
          <option key={trim}>{trim}</option>
        ))}
        <option value={OTHER}>Other (type it)</option>
      </select>
      <FieldError name="variant" errors={errors} />
    </div>
  );
}
