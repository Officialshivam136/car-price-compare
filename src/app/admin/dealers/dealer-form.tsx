"use client";

import { useActionState } from "react";
import { BRANDS } from "../../../lib/catalogue.ts";
import { ErrorSummary, Field, FieldError, keepValues } from "../../form-parts.tsx";
import { saveDealerAction } from "../actions.ts";

type Dealer = { id: number; name: string; city: string; brand: string; email: string; authorised: boolean; active: boolean };

export function DealerForm({ dealer, cities }: { dealer?: Dealer; cities: string[] }) {
  const [{ errors }, action, pending] = useActionState(saveDealerAction.bind(null, dealer?.id ?? null), { errors: {} });

  return (
    <form action={action} onSubmit={keepValues(action)} noValidate>
      <fieldset className="card pair">
        <legend>{dealer ? "Edit dealer" : "Add a dealer"}</legend>
        <Field name="name" label="Dealer name" defaultValue={dealer?.name} errors={errors} />
        <Field name="city" label="City" list="cities" defaultValue={dealer?.city} errors={errors} />
        <datalist id="cities">
          {cities.map((city) => (
            <option key={city} value={city} />
          ))}
        </datalist>
        <div className="field">
          <label htmlFor="brand">Brand sold</label>
          <select id="brand" name="brand" defaultValue={dealer?.brand ?? ""}>
            <option value="" disabled>
              Choose a brand
            </option>
            {BRANDS.map((brand) => (
              <option key={brand}>{brand}</option>
            ))}
          </select>
          <FieldError name="brand" errors={errors} />
        </div>
        <div>
          <Field name="email" label="Quote request email" type="email" defaultValue={dealer?.email} errors={errors} />
        </div>
        <label className="choice">
          <input type="checkbox" name="authorised" defaultChecked={dealer?.authorised ?? false} /> Authorised dealer
        </label>
        <label className="choice">
          <input type="checkbox" name="active" defaultChecked={dealer?.active ?? true} /> Receives new requests
        </label>
      </fieldset>
      <ErrorSummary errors={errors} />
      <button type="submit" disabled={pending}>
        {dealer ? "Save changes" : "Add dealer"}
      </button>
    </form>
  );
}
