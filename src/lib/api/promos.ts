import "server-only";
import { requireToken } from "@/lib/auth/currentUser";
import { PromoSchema } from "@/types/promo";
import { apiRequest } from "./client";

/** GET /promo-codes: the signed-in organizer's codes. */
export async function getPromos() {
  const result = await apiRequest("/promo-codes", { token: await requireToken(), schema: PromoSchema.array().nullable() });
  return result.ok ? (result.data ?? []) : [];
}

export async function getPromo(id: string) {
  const result = await apiRequest(`/promo-codes/${encodeURIComponent(id)}`, { token: await requireToken(), schema: PromoSchema });
  return result.ok ? result.data : null;
}
