"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { PROMO_TIME_ZONE } from "@/components/organizerComponent/promos/promoFormat";
import { apiRequest } from "@/lib/api/client";
import { getAccessToken } from "@/lib/auth/session";
import { zonedIso } from "@/lib/timezone";
import { type Promo, PromoFormSchema, PromoSchema } from "@/types/promo";

// /promo-codes: the signed-in organizer's codes.

export type PromoResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string; errors?: Record<string, string> };

const LIST = "/organizer/promos";
const SIGNED_OUT = { ok: false, error: "Your session ended. Sign in again." } as const;
const Id = z.uuid();

/** "YYYY-MM-DD" in the promo time zone: valid from its first second to its last. */
const dayStart = (day: string) => zonedIso(day, "00:00", PROMO_TIME_ZONE);
const dayEnd = (day: string) => zonedIso(day, "23:59:59", PROMO_TIME_ZONE);

function failure(result: { status: number; message: string }, fallback: string): PromoResult<never> {
  if (result.status === 0 || result.status === 429 || result.status >= 500) return { ok: false, error: result.message };
  if (/already|duplicate|exists/i.test(result.message)) {
    return { ok: false, error: "Check the form.", errors: { code: "You already have a code with this name." } };
  }
  if (/used/i.test(result.message)) return { ok: false, error: "This code has been used, so it can only be turned off." };
  return { ok: false, error: fallback };
}

function toBody(input: z.input<typeof PromoFormSchema>) {
  const parsed = PromoFormSchema.safeParse(input);
  if (!parsed.success) return null;
  const form = parsed.data;
  const percentage = form.discount_type === "percentage";
  return {
    code: form.code,
    discount_type: form.discount_type,
    discount_value: form.discount_value,
    ...(percentage && form.max_discount_amount ? { max_discount_amount: Number(form.max_discount_amount) } : {}),
    ...(form.event_id === "all" ? {} : { event_id: form.event_id }),
    usage_limit: form.usage_limit,
    per_user_limit: form.per_user_limit,
    valid_from: dayStart(form.starts_on),
    valid_until: dayEnd(form.ends_on),
  };
}

export async function createPromoAction(input: z.input<typeof PromoFormSchema>): Promise<PromoResult<Promo>> {
  const body = toBody(input);
  if (!body) return { ok: false, error: "Check the form." };
  const token = await getAccessToken();
  if (!token) return SIGNED_OUT;

  const result = await apiRequest("/promo-codes", { method: "POST", token, body, schema: PromoSchema });
  if (!result.ok) return failure(result, "We couldn't create the code. Check it and try again.");
  revalidatePath(LIST);
  return { ok: true, data: result.data };
}

export async function updatePromoAction(id: string, input: z.input<typeof PromoFormSchema>): Promise<PromoResult<Promo>> {
  const body = toBody(input);
  if (!body || !Id.safeParse(id).success) return { ok: false, error: "Check the form." };
  const token = await getAccessToken();
  if (!token) return SIGNED_OUT;

  const result = await apiRequest(`/promo-codes/${id}`, { method: "PUT", token, body, schema: PromoSchema });
  if (!result.ok) return failure(result, "We couldn't save the code. Check it and try again.");
  revalidatePath(LIST);
  return { ok: true, data: result.data };
}

export async function setPromoActiveAction(id: string, active: boolean): Promise<PromoResult<Promo>> {
  if (!Id.safeParse(id).success) return { ok: false, error: "Unknown promo code." };
  const token = await getAccessToken();
  if (!token) return SIGNED_OUT;

  const result = await apiRequest(`/promo-codes/${id}`, {
    method: "PUT",
    token,
    body: { is_active: active },
    schema: PromoSchema,
  });
  if (!result.ok) return failure(result, "We couldn't change the code. Try again.");
  revalidatePath(LIST);
  return { ok: true, data: result.data };
}

export async function deletePromoAction(id: string): Promise<PromoResult> {
  if (!Id.safeParse(id).success) return { ok: false, error: "Unknown promo code." };
  const token = await getAccessToken();
  if (!token) return SIGNED_OUT;

  const result = await apiRequest(`/promo-codes/${id}`, { method: "DELETE", token, schema: z.unknown() });
  if (!result.ok) return failure(result, "We couldn't delete the code. Try again.");
  revalidatePath(LIST);
  return { ok: true, data: undefined };
}
