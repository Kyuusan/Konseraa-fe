"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { apiRequest } from "@/lib/api/client";
import { getAccessToken } from "@/lib/auth/session";

/** PUT /notifications/{id} { read: true } for each one; the unread badge follows. */
export async function markNotificationsReadAction(ids: string[]): Promise<{ ok: boolean }> {
  const parsed = z.array(z.uuid()).max(200).safeParse(ids);
  if (!parsed.success) return { ok: false };
  const token = await getAccessToken();
  if (!token) return { ok: false };

  const results = await Promise.all(
    parsed.data.map((id) =>
      apiRequest(`/notifications/${id}`, { method: "PUT", token, body: { read: true }, schema: z.unknown() }),
    ),
  );
  revalidatePath("/", "layout");
  return { ok: results.every((result) => result.ok) };
}
