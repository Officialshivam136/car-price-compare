import { isIsoDate } from "./dates.ts";
import { LINE_SPECS } from "./lines.ts";
import { formatRupees, parseRupees } from "./money.ts";

export type Line = { code: string; label: string; amountPaise: number };
export type Errors = Record<string, string>;

export type ValidQuote = {
  chassisNumber: string;
  manufacturingDate: string;
  stockLocation: string | null;
  deliveryDate: string | null;
  validityDate: string;
  totalPaise: number;
  lines: Line[];
};

export function totalOf(lines: readonly { amountPaise: number }[]): number {
  return lines.reduce((sum, line) => sum + line.amountPaise, 0);
}

/**
 * Validates a raw dealer submission. Field names: chassisNumber, manufacturingDate, stockLocation,
 * deliveryDate, validityDate, total, binding, and line_<code> for each standard line.
 * The total is recalculated here from the lines; the dealer's figure must match it exactly.
 */
export function validateQuote(
  raw: Record<string, string>,
  today: string,
): { ok: true; quote: ValidQuote } | { ok: false; errors: Errors } {
  const errors: Errors = {};
  const get = (name: string) => (raw[name] ?? "").trim();

  const chassisNumber = get("chassisNumber").toUpperCase().replace(/\s/g, "");
  if (!chassisNumber) errors.chassisNumber = "Chassis number is required.";
  else if (!/^[A-Z0-9-]{6,25}$/.test(chassisNumber))
    errors.chassisNumber = "Enter the chassis number as 6–25 letters and digits.";

  const manufacturingDate = get("manufacturingDate");
  if (!manufacturingDate) errors.manufacturingDate = "Manufacturing date is required.";
  else if (!isIsoDate(manufacturingDate)) errors.manufacturingDate = "Enter a real date.";
  else if (manufacturingDate > today) errors.manufacturingDate = "Manufacturing date cannot be in the future.";

  const validityDate = get("validityDate");
  if (!validityDate) errors.validityDate = "Validity date is required.";
  else if (!isIsoDate(validityDate)) errors.validityDate = "Enter a real date.";
  else if (validityDate <= today) errors.validityDate = "Validity date must be in the future.";

  const deliveryDate = get("deliveryDate");
  if (deliveryDate && !isIsoDate(deliveryDate)) errors.deliveryDate = "Enter a real date.";
  else if (deliveryDate && deliveryDate < today) errors.deliveryDate = "Delivery date cannot be in the past.";

  const stockLocation = get("stockLocation");
  if (stockLocation.length > 120) errors.stockLocation = "Keep this under 120 characters.";

  const lines: Line[] = [];
  for (const spec of LINE_SPECS) {
    const field = `line_${spec.code}`;
    const text = get(field);
    if (!text) {
      if (spec.need === "required") errors[field] = `${spec.label} is required.`;
      continue;
    }
    const paise = parseRupees(text);
    if (paise === null) errors[field] = "Enter an amount in rupees, for example 12,500.";
    else if (spec.need === "required" && paise === 0) errors[field] = "This must be more than zero.";
    else lines.push({ code: spec.code, label: spec.label, amountPaise: spec.isDiscount ? 0 - paise : paise });
  }

  const submittedTotal = parseRupees(get("total"));
  const calculated = totalOf(lines);
  const linesAreValid = !Object.keys(errors).some((key) => key.startsWith("line_"));
  if (submittedTotal === null) errors.total = "Enter the all-in total in rupees.";
  else if (linesAreValid && submittedTotal !== calculated)
    errors.total = `The total does not match the lines, which add up to ${formatRupees(calculated)}.`;
  else if (linesAreValid && calculated <= 0) errors.total = "The all-in total must be more than zero.";

  if (get("binding") !== "on") errors.binding = "Confirm that this price is binding until the validity date.";

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    quote: {
      chassisNumber,
      manufacturingDate,
      stockLocation: stockLocation || null,
      deliveryDate: deliveryDate || null,
      validityDate,
      totalPaise: calculated,
      lines,
    },
  };
}
