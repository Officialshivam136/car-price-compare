"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "../db/index.ts";
import { todayInIndia } from "../lib/dates.ts";
import { emailBuyerAboutQuote, emailBuyerConfirmation, emailDealersForRequest } from "../lib/notifications.ts";
import { validateQuote } from "../lib/quote-validation.ts";
import { allowAttempt } from "../lib/rate-limit.ts";
import { validateRequest } from "../lib/request-validation.ts";
import { confirmRequest, createRequest, getConfirmation, listAvailability, submitQuote } from "../lib/service.ts";
import { formValues, type FormState } from "./form-values.ts";
import { clientIp } from "./server-auth.ts";

/** Email runs after the data is saved; a mail or logging fault is reported, not shown as a failed save. */
async function quietly(task: Promise<void>) {
  await task.catch((error) => console.error("Notification failed", error));
}

export async function createRequestAction(_previous: FormState, data: FormData): Promise<FormState> {
  const db = await getDb();
  const result = validateRequest(formValues(data), await listAvailability(db));
  if (!result.ok) return { errors: result.errors };

  // Each request sends email, so cap how many one connection can create.
  const limit = Number(process.env.REQUEST_LIMIT_PER_HOUR) || 10;
  if (!(await allowAttempt(db, `request:${await clientIp()}`, limit, 3600)))
    return { errors: { form: "Too many requests from your connection. Try again in an hour." } };

  // And cap confirmation emails to any one inbox. Only a hash of the address is kept as the key.
  const inbox = createHash("sha256").update(result.request.buyerEmail.toLowerCase()).digest("base64url");
  const perDay = Number(process.env.EMAIL_LIMIT_PER_DAY) || 3;
  if (!(await allowAttempt(db, `inbox:${inbox}`, perDay, 86_400)))
    return { errors: { form: "This email address has reached today's request limit. Try again tomorrow." } };

  const { id, shareToken } = await createRequest(db, result.request);
  await quietly(emailBuyerConfirmation(db, id));
  redirect(`/compare/${shareToken}`);
}

export async function confirmRequestAction(token: string) {
  const db = await getDb();
  const id = await confirmRequest(db, token);
  if (id !== null) await quietly(emailDealersForRequest(db, id));
  const request = await getConfirmation(db, token);
  redirect(request?.confirmedAt ? `/compare/${request.shareToken}` : `/confirm/${token}`);
}

export async function submitQuoteAction(token: string, _previous: FormState, data: FormData): Promise<FormState> {
  const result = validateQuote(formValues(data), todayInIndia());
  if (!result.ok) return { errors: result.errors };
  const db = await getDb();
  const saved = await submitQuote(db, token, result.quote);
  if (!saved) return { errors: { form: "This quote was already submitted, or the link is not valid. Reload the page." } };
  await quietly(emailBuyerAboutQuote(db, token));
  revalidatePath(`/quote/${token}`);
  redirect(`/quote/${token}`);
}
