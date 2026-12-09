"use server";

import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { apiRequest } from "@/lib/api/client";
import { getAccessToken } from "@/lib/auth/session";
import { type PayoutAccount, PayoutAccountFormSchema, PayoutAccountSchema } from "@/types/payout";

export type PayoutAccountResult = { ok: true; data: PayoutAccount } | { ok: false; error: string };

/** PUT /organizer/payout-account: the full number is only sent, the page shows the last 4 digits. */
export async function savePayoutAccountAction(input: z.input<typeof PayoutAccountFormSchema>): Promise<PayoutAccountResult> {
  const parsed = PayoutAccountFormSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form." };
  const token = await getAccessToken();
  if (!token) return { ok: false, error: "Your session ended. Sign in again." };

  const result = await apiRequest("/organizer/payout-account", {
    method: "PUT",
    token,
    body: parsed.data,
    schema: PayoutAccountSchema,
  });
  if (!result.ok) {
    if (result.status === 0 || result.status === 429 || result.status >= 500) return { ok: false, error: result.message };
    if (result.status === 400) return { ok: false, error: "Check the bank name, the account holder and the account number." };
    return { ok: false, error: "We couldn't save the bank account. Try again." };
  }
  revalidatePath("/organizer/payouts");
  return { ok: true, data: result.data };
}
