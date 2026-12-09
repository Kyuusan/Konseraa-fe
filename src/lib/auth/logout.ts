"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { apiRequest } from "@/lib/api/client";
import { clearSession, getRefreshToken } from "./session";

/** Ends the session on the backend too, so the refresh token stops working. */
export async function logoutAction() {
  const refreshToken = await getRefreshToken();
  if (refreshToken) {
    const result = await apiRequest("/auth/logout", {
      method: "POST",
      body: { refresh_token: refreshToken },
      schema: z.unknown(),
    });
    // The cookies go either way; a token the backend no longer knows is already signed out.
    if (!result.ok && result.status !== 401) console.error(`[auth] logout failed: ${result.message}`);
  }
  await clearSession();
  redirect("/login");
}
