"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getFavoriteIds } from "@/lib/api/favorites";
import { apiRequest } from "@/lib/api/client";
import { getAccessToken } from "@/lib/auth/session";

/** The signed-in user's saved event ids, or null for visitors. */
export async function favoriteIdsAction(): Promise<string[] | null> {
  if (!(await getAccessToken())) return null;
  return getFavoriteIds();
}

/** POST or DELETE /community/favorites; false when it did not save. */
export async function setFavoriteAction(eventId: string, saved: boolean): Promise<boolean> {
  if (!z.uuid().safeParse(eventId).success) return false;
  const token = await getAccessToken();
  if (!token) return false;
  const result = saved
    ? await apiRequest("/community/favorites", { method: "POST", token, body: { event_id: eventId }, schema: z.unknown() })
    : await apiRequest(`/community/favorites/${eventId}`, { method: "DELETE", token, schema: z.unknown() });
  // Saving twice or removing what is gone leaves the list as wanted.
  const ok = result.ok || result.status === 409 || result.status === 404;
  if (ok) revalidatePath("/saved");
  return ok;
}
