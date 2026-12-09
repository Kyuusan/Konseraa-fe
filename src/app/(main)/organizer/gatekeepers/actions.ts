"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { apiRequest } from "@/lib/api/client";
import { getAccessToken } from "@/lib/auth/session";
import { type Gatekeeper, GatekeeperFormSchema, GatekeeperSchema } from "@/types/gatekeeper";

// /organizer/gatekeepers: gate accounts the signed-in organizer manages.

export type GatekeeperResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const PAGE = "/organizer/gatekeepers";
const SIGNED_OUT = { ok: false, error: "Your session ended. Sign in again." } as const;
const Id = z.uuid();
const Password = z.string().min(10).max(72);

function failure(result: { status: number; message: string }, fallback: string) {
  if (result.status === 0 || result.status === 429 || result.status >= 500) return result.message;
  if (/already uses this email/i.test(result.message)) return "An account already uses this email.";
  if (/does not belong|not found/i.test(result.message)) return "This gatekeeper no longer exists. Refresh the page.";
  if (/not own|own events/i.test(result.message)) return "You can only assign your own events.";
  return fallback;
}

export async function createGatekeeperAction(input: z.input<typeof GatekeeperFormSchema>): Promise<GatekeeperResult<Gatekeeper>> {
  const parsed = GatekeeperFormSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the form." };
  const token = await getAccessToken();
  if (!token) return SIGNED_OUT;

  const result = await apiRequest("/organizer/gatekeepers", {
    method: "POST",
    token,
    body: parsed.data,
    schema: GatekeeperSchema,
  });
  if (!result.ok) return { ok: false, error: failure(result, "We couldn't create the account. Try again.") };
  revalidatePath(PAGE);
  return { ok: true, data: result.data };
}

export async function setGatekeeperActiveAction(id: string, active: boolean): Promise<GatekeeperResult<Gatekeeper>> {
  if (!Id.safeParse(id).success) return { ok: false, error: "Unknown gatekeeper." };
  const token = await getAccessToken();
  if (!token) return SIGNED_OUT;

  const result = await apiRequest(`/organizer/gatekeepers/${id}`, {
    method: "PUT",
    token,
    body: { active },
    schema: GatekeeperSchema,
  });
  if (!result.ok) return { ok: false, error: failure(result, "We couldn't change the account. Try again.") };
  revalidatePath(PAGE);
  return { ok: true, data: result.data };
}

/** Sets a new temporary password; the gatekeeper must replace it at the next sign-in. */
export async function resetGatekeeperPasswordAction(id: string, password: string): Promise<GatekeeperResult> {
  if (!Id.safeParse(id).success || !Password.safeParse(password).success) {
    return { ok: false, error: "That password can't be used." };
  }
  const token = await getAccessToken();
  if (!token) return SIGNED_OUT;

  const result = await apiRequest(`/organizer/gatekeepers/${id}/password`, {
    method: "PUT",
    token,
    body: { password },
    schema: z.unknown(),
  });
  if (!result.ok) return { ok: false, error: failure(result, "We couldn't reset the password. Try again.") };
  revalidatePath(PAGE);
  return { ok: true, data: undefined };
}

export async function deleteGatekeeperAction(id: string): Promise<GatekeeperResult> {
  if (!Id.safeParse(id).success) return { ok: false, error: "Unknown gatekeeper." };
  const token = await getAccessToken();
  if (!token) return SIGNED_OUT;

  const result = await apiRequest(`/organizer/gatekeepers/${id}`, { method: "DELETE", token, schema: z.unknown() });
  if (!result.ok) return { ok: false, error: failure(result, "We couldn't remove the account. Try again.") };
  revalidatePath(PAGE);
  return { ok: true, data: undefined };
}
