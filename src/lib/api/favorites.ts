import "server-only";
import { z } from "zod";
import { getAccessToken } from "@/lib/auth/session";
import { apiRequest } from "./client";

/** GET /community/favorites: ids of the events the signed-in user saved. */
export async function getFavoriteIds() {
  const token = await getAccessToken();
  if (!token) return [];
  const result = await apiRequest("/community/favorites", {
    token,
    schema: z.array(z.object({ event_id: z.uuid() })).nullable(),
  });
  return result.ok ? (result.data ?? []).map((favorite) => favorite.event_id) : [];
}
