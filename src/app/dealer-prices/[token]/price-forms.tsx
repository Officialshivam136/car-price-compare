"use client";

import { useActionState, useState } from "react";
import { fuelsFor, gearboxesFor } from "../../../lib/powertrain.ts";
import { VARIANTS } from "../../../lib/variants.ts";
import { ErrorSummary, Field, FieldError, keepValues } from "../../form-parts.tsx";
import { addPriceAction, updatePriceAction } from "./actions.ts";

export function UpdatePriceForm({ token, priceId, current }: { token: string; priceId: number; current: string }) {
  const [{ errors }, action, pending] = useActionState(updatePriceAction.bind(null, token, priceId), { errors: {} });
  return (
    <form action={action} onSubmit={keepValues(action)} noValidate>
      <Field
        name={`price-${priceId}`}
        label="Ex-showroom price"
        inputMode="decimal"
        defaultValue={current}
        rupees
        errors={errors}
      />
      <button type="submit" disabled={pending}>
        Update price
      </button>
    </form>
  );
}

export function AddPriceForm({ token, brand, models }: { token: string; brand: string; models: readonly string[] }) {
  const [{ errors }, action, pending] = useActionState(addPriceAction.bind(null, token), { errors: {} });
  const [model, setModel] = useState("");
  const selects = [
    { name: "fuel", label: "Fuel", options: fuelsFor(model) },
    { name: "transmission", label: "Gearbox", options: gearboxesFor(model) },
  ];

  return (
    <form action={action} onSubmit={keepValues(action)} noValidate>
      <fieldset className="card pair">
        <legend>Add a price</legend>
        <div className="field">
          <label htmlFor="model">Model</label>
          <select id="model" name="model" value={model} onChange={(e) => setModel(e.target.value)}>
            <option value="" disabled>
              Choose a model
            </option>
            {models.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <FieldError name="model" errors={errors} />
        </div>
        <div>
          <Field name="variant" label="Variant" list="variant-list" errors={errors} />
          <datalist id="variant-list">
            {VARIANTS[brand]?.[model]?.map((variant) => (
              <option key={variant} value={variant} />
            ))}
          </datalist>
        </div>
        {selects.map(({ name, label, options }) => (
          <div className="field" key={name}>
            <label htmlFor={name}>{label}</label>
            <select id={name} name={name} key={model} defaultValue={options.length === 1 ? options[0] : ""}>
              <option value="" disabled>
                Choose {label.toLowerCase()}
              </option>
              {options.map((option) => (
                <option key={option}>{option}</option>
              ))}
            </select>
            <FieldError name={name} errors={errors} />
          </div>
        ))}
        <div className="wide">
          <Field name="price" label="New price (ex-showroom, incl. GST)" inputMode="decimal" rupees errors={errors} />
        </div>
      </fieldset>
      <ErrorSummary errors={errors} />
      <button type="submit" disabled={pending}>
        Save price
      </button>
    </form>
  );
}
