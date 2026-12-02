import { CATALOGUE } from "./catalogue.ts";
import { fuelsFor, gearboxesFor } from "./powertrain.ts";
import type { Errors } from "./quote-validation.ts";

export type ValidRequest = {
  make: string;
  model: string;
  variant: string;
  fuel: string;
  transmission: string;
  colour: string;
  city: string;
  financeNeeded: boolean;
  hasExchange: boolean;
  exchangeCar: string | null;
  buyerName: string;
  buyerPhone: string;
  buyerEmail: string;
};

export function validateRequest(
  raw: Record<string, string>,
  /** Cities with an active dealer, for each brand. */
  availability: Record<string, readonly string[]>,
): { ok: true; request: ValidRequest } | { ok: false; errors: Errors } {
  const errors: Errors = {};
  const get = (name: string) => (raw[name] ?? "").trim();

  const text = (name: string, label: string) => {
    const value = get(name);
    if (!value) errors[name] = `${label} is required.`;
    else if (value.length > 80) errors[name] = "Keep this under 80 characters.";
    return value;
  };

  const make = get("make");
  const models = CATALOGUE[make];
  if (!models) errors.make = "Choose a brand.";
  const model = get("model");
  if (!models?.includes(model)) errors.model = "Choose a model from the list.";
  const variant = text("variant", "Variant");
  const fuel = get("fuel");
  if (!fuelsFor(model).includes(fuel)) errors.fuel = "Choose a fuel.";
  const transmission = get("transmission");
  if (!gearboxesFor(model).includes(transmission)) errors.transmission = "Choose a gearbox.";
  const colour = text("colour", "Colour");
  const buyerName = text("buyerName", "Your name");

  const city = get("city");
  if (!availability[make]?.includes(city)) errors.city = "Choose a city from the list.";

  // Accepts "98765 43210", "+91 98765-43210" or "098765 43210"; stores the 10 digits.
  const buyerPhone = get("buyerPhone").replace(/[\s-]/g, "").replace(/^(\+91|91(?=\d{10}$)|0)/, "");
  if (!/^[6-9]\d{9}$/.test(buyerPhone)) errors.buyerPhone = "Enter a 10-digit Indian mobile number.";

  const buyerEmail = get("buyerEmail");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail) || buyerEmail.length > 120)
    errors.buyerEmail = "Enter a valid email address.";

  const hasExchange = get("hasExchange") === "on";
  const exchangeCar = get("exchangeCar");
  if (hasExchange && !exchangeCar) errors.exchangeCar = "Tell us which car you want to exchange.";
  else if (hasExchange && exchangeCar.length > 120) errors.exchangeCar = "Keep this under 120 characters.";

  if (get("consent") !== "on") errors.consent = "Agree to the privacy notice to send your request.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    request: {
      make,
      model,
      variant,
      fuel,
      transmission,
      colour,
      city,
      financeNeeded: get("financeNeeded") === "on",
      hasExchange,
      exchangeCar: hasExchange ? exchangeCar : null,
      buyerName,
      buyerPhone,
      buyerEmail,
    },
  };
}
