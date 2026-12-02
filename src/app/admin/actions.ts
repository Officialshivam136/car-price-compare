"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getDb } from "../../db/index.ts";
import {
  deleteRequest,
  getAdminRequest,
  getDealer,
  listDealers,
  reopenQuote,
  saveDealer,
  setQuoteStale,
} from "../../lib/admin.ts";
import { adminConfig, passwordMatches } from "../../lib/admin-session.ts";
import { validateDealer } from "../../lib/dealer-validation.ts";
import { resetPriceToken } from "../../lib/prices.ts";
import { emailBuyerConfirmation, emailDealerForQuote, emailDealersForRequest } from "../../lib/notifications.ts";
import { confirmRequest } from "../../lib/service.ts";
import { allowAttempt, resetAttempts } from "../../lib/rate-limit.ts";
import { formValues, type FormState } from "../form-values.ts";
import { clientIp, endAdminSession, requireAdmin, startAdminSession } from "../server-auth.ts";

const FIFTEEN_MINUTES = 15 * 60;

export async function loginAction(_previous: FormState, data: FormData): Promise<FormState> {
  const config = adminConfig();
  if (!config) return { errors: { form: "Admin is not configured on this server." } };

  const db = await getDb();
  const key = `login:${await clientIp()}`;
  // The shared counter still applies if an attacker rotates or fakes addresses.
  const allowed =
    (await allowAttempt(db, key, 5, FIFTEEN_MINUTES)) && (await allowAttempt(db, "login:all", 50, FIFTEEN_MINUTES));
  if (!allowed) return { errors: { form: "Too many attempts. Try again in 15 minutes." } };
  if (!passwordMatches(String(data.get("password") ?? ""), config)) return { errors: { form: "Wrong password." } };

  await resetAttempts(db, key);
  await startAdminSession();
  redirect("/admin");
}

export async function logoutAction() {
  await endAdminSession();
  redirect("/admin/login");
}

export async function saveDealerAction(id: number | null, _previous: FormState, data: FormData): Promise<FormState> {
  await requireAdmin();
  const db = await getDb();
  if (id !== null && !(await getDealer(db, id))) return { errors: { form: "That dealer no longer exists." } };

  const cities = (await listDealers(db)).filter((d) => d.id !== id).map((d) => d.city);
  const result = validateDealer(formValues(data), cities);
  if (!result.ok) return { errors: result.errors };
  if (!(await saveDealer(db, result.dealer, id ?? undefined)))
    return { errors: { name: "A dealer with this name already sells this brand in this city." } };

  revalidatePath("/admin/dealers");
  redirect("/admin/dealers");
}

export async function setStaleAction(requestId: number, quoteId: number, stale: boolean) {
  await requireAdmin();
  await setQuoteStale(await getDb(), quoteId, stale);
  revalidatePath(`/admin/requests/${requestId}`);
}

export async function resetPriceLinkAction(dealerId: number) {
  await requireAdmin();
  await resetPriceToken(await getDb(), dealerId);
  revalidatePath(`/admin/dealers/${dealerId}`);
}

/** For a buyer the admin has verified another way, such as by phone. */
export async function confirmForBuyerAction(requestId: number) {
  await requireAdmin();
  const db = await getDb();
  const token = (await getAdminRequest(db, requestId))?.request.confirmToken;
  if (token && (await confirmRequest(db, token)) !== null) await emailDealersForRequest(db, requestId);
  revalidatePath(`/admin/requests/${requestId}`);
}

export async function resendConfirmationAction(requestId: number) {
  await requireAdmin();
  await emailBuyerConfirmation(await getDb(), requestId);
  revalidatePath(`/admin/requests/${requestId}`);
}

export async function reopenQuoteAction(requestId: number, quoteId: number, data: FormData) {
  await requireAdmin();
  const reason = String(data.get("reason") ?? "").trim().slice(0, 200);
  const db = await getDb();
  // The quote must belong to the request the admin is looking at.
  const belongs = (await getAdminRequest(db, requestId))?.quotes.some((q) => q.quote.id === quoteId);
  if (reason && belongs && (await reopenQuote(db, quoteId, reason)))
    await emailDealerForQuote(db, quoteId, undefined, reason);
  revalidatePath(`/admin/requests/${requestId}`);
}

export async function deleteRequestAction(requestId: number, data: FormData) {
  await requireAdmin();
  if (data.get("sure") !== "on") return;
  await deleteRequest(await getDb(), requestId);
  revalidatePath("/admin");
  redirect("/admin");
}

export async function resendDealerEmailAction(requestId: number, quoteId: number) {
  await requireAdmin();
  await emailDealerForQuote(await getDb(), quoteId);
  revalidatePath(`/admin/requests/${requestId}`);
}
