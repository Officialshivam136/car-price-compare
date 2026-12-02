"use client";

import { useActionState, useState } from "react";
import { BRANDS, CATALOGUE } from "../lib/catalogue.ts";
import { createRequestAction } from "./actions.ts";
import { fuelsFor, gearboxesFor } from "../lib/powertrain.ts";
import { COMMON_COLOURS } from "./colours.ts";
import { ErrorSummary, Field, FieldError, keepValues } from "./form-parts.tsx";
import { VariantField } from "./variant-field.tsx";

export function RequestForm({ availability }: { availability: Record<string, string[]> }) {
  const brands = BRANDS.filter((brand) => availability[brand]);
  const [make, setMake] = useState("");
  const [model, setModel] = useState("");
  const cities = availability[make] ?? [];
  const [{ errors }, action, pending] = useActionState(createRequestAction, { errors: {} });
  const [hasExchange, setHasExchange] = useState(false);
  const [colour, setColour] = useState("");

  return (
    <form className="search" action={action} onSubmit={keepValues(action)} noValidate>
      <fieldset className="pair trio">
        <legend>Which car do you want?</legend>
        <div className="field">
          <label htmlFor="make">Brand</label>
          <select id="make" name="make" value={make} onChange={(e) => {
            setMake(e.target.value);
            setModel("");
          }}>
            <option value="" disabled>
              Choose a brand
            </option>
            {brands.map((brand) => (
              <option key={brand}>{brand}</option>
            ))}
          </select>
          <FieldError name="make" errors={errors} />
        </div>
        <div className="field">
          <label htmlFor="model">Model</label>
          {/* Keyed on the brand so that changing it clears the old choice. */}
          <select id="model" name="model" key={make} defaultValue="" onChange={(e) => setModel(e.target.value)}>
            <option value="" disabled>
              {make ? "Choose a model" : "Choose a brand first"}
            </option>
            {CATALOGUE[make]?.map((model) => (
              <option key={model}>{model}</option>
            ))}
          </select>
          <FieldError name="model" errors={errors} />
        </div>
        <VariantField key={`${make}/${model}`} make={make} model={model} errors={errors} />
        {[
          { name: "fuel", label: "Fuel", options: fuelsFor(model) },
          { name: "transmission", label: "Gearbox", options: gearboxesFor(model) },
        ].map(({ name, label, options }) => (
          <div className="field" key={name}>
            <label htmlFor={name}>{label}</label>
            {/* An electric-only model leaves one choice, which is then preselected. */}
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
        <Field name="colour" label="Colour" value={colour} onChange={(e) => setColour(e.target.value)} errors={errors} />
        <div className="field">
          <label htmlFor="city">City</label>
          <select id="city" name="city" key={make} defaultValue={cities.length === 1 ? cities[0] : ""}>
            <option value="" disabled>
              {make ? "Choose a city" : "Choose a brand first"}
            </option>
            {cities.map((city) => (
              <option key={city}>{city}</option>
            ))}
          </select>
          <FieldError name="city" errors={errors} />
        </div>
        <div className="swatches wide">
          {COMMON_COLOURS.map(({ name, hex }) => (
            <button type="button" key={name} aria-pressed={colour === name} onClick={() => setColour(name)}>
              <i style={{ background: hex }} aria-hidden="true" />
              {name}
            </button>
          ))}
        </div>
        <label className="choice">
          <input type="checkbox" name="financeNeeded" /> I need finance
        </label>
        <label className="choice">
          <input type="checkbox" name="hasExchange" onChange={(e) => setHasExchange(e.target.checked)} /> I have a car to
          exchange
        </label>
        {hasExchange && (
          <div className="wide">
            <Field name="exchangeCar" label="Car to exchange" hint="Make, model, year and km run" errors={errors} />
          </div>
        )}
      </fieldset>

      <fieldset className="pair trio">
        <legend>Where should quotes reach you?</legend>
        <Field name="buyerName" label="Your name" autoComplete="name" errors={errors} />
        <Field name="buyerPhone" label="Mobile number" type="tel" autoComplete="tel" errors={errors} />
        <Field name="buyerEmail" label="Email" type="email" autoComplete="email" errors={errors} />
        <p className="hint">Dealers see your first name only, never your phone number or email.</p>
      </fieldset>

      <div className="search-foot">
        <label className="choice">
          <input type="checkbox" name="consent" />
          <span>
            I agree to my details being used as the{" "}
            <a href="/privacy" target="_blank" rel="noreferrer">
              privacy notice
            </a>{" "}
            describes.
          </span>
        </label>
        <FieldError name="consent" errors={errors} />
        <ErrorSummary errors={errors} />
        <button type="submit" disabled={pending}>
          {pending ? "Sending…" : "Request quotes"}
        </button>
      </div>
    </form>
  );
}
