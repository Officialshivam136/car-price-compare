// Shared by client forms and server actions, so it must not be a "use client" module.
import type { Errors } from "../lib/quote-validation.ts";

export type FormState = { errors: Errors };

export function formValues(data: FormData): Record<string, string> {
  return Object.fromEntries([...data.entries()].filter((e): e is [string, string] => typeof e[1] === "string"));
}
