"use server";

import { revalidatePath } from "next/cache";
import { getDb } from "../../../db/index.ts";
import { getDealerPriceList, parsePrice, PRICE_ERROR, removePrice, savePrice, updatePrice, validatePrice } from "../../../lib/prices.ts";
import { formValues, type FormState } from "../../form-values.ts";

// The private token is the dealer's authority, so every action looks the dealer up from it.
async function dealerFor(token: string) {
  const db = await getDb();
  const list = await getDealerPriceList(db, token);
  return list ? { db, dealer: list.dealer } : null;
}

const GONE = { errors: { form: "This link no longer works. Ask the administrator for a new one." } };

export async function addPriceAction(token: string, _previous: FormState, data: FormData): Promise<FormState> {
  const found = await dealerFor(token);
  if (!found) return GONE;
  const result = validatePrice(formValues(data), found.dealer.brand);
  if (!result.ok) return { errors: result.errors };
  await savePrice(found.db, found.dealer.id, result.price);
  revalidatePath(`/dealer-prices/${token}`);
  return { errors: {} };
}

export async function updatePriceAction(token: string, priceId: number, _previous: FormState, data: FormData): Promise<FormState> {
  const found = await dealerFor(token);
  if (!found) return GONE;
  const paise = parsePrice(String(data.get(`price-${priceId}`) ?? ""));
  if (paise === null) return { errors: { [`price-${priceId}`]: PRICE_ERROR } };
  await updatePrice(found.db, found.dealer.id, priceId, paise);
  revalidatePath(`/dealer-prices/${token}`);
  return { errors: {} };
}

export async function removePriceAction(token: string, priceId: number) {
  const found = await dealerFor(token);
  if (found) await removePrice(found.db, found.dealer.id, priceId);
  revalidatePath(`/dealer-prices/${token}`);
}
