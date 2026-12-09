import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { apiRequest } from "@/lib/api/client";
import { type Me, MeSchema, type UserRole } from "@/types/user";
import { getAccessToken } from "./session";

/** GET /users/me for this request, or null when signed out. Cached per render. */
export const getMe = cache(async (): Promise<Me | null> => {
  const token = await getAccessToken();
  if (!token) return null;
  const result = await apiRequest("/users/me", { token, schema: MeSchema });
  return result.ok ? result.data : null;
});

/** Name and email for headbars and profile summaries. */
export const accountOf = (me: Me) => ({ name: me.profile?.full_name || me.email, email: me.email });

const ADMIN_ROLES: UserRole[] = ["super_admin", "admin_event"];
export const isAdmin = (me: Me) => me.roles.some((role) => ADMIN_ROLES.includes(role));
export const isGatekeeper = (me: Me) => me.roles.includes("gatekeeper");

/** Where each kind of account lands after signing in. */
export function homeFor(roles: UserRole[]) {
  if (roles.some((role) => ADMIN_ROLES.includes(role))) return "/admin/dashboard";
  if (roles.includes("gatekeeper")) return "/gate";
  return "/home";
}

/** Signed-in pages: anyone else goes to sign in and comes back here afterwards. */
export async function requireMe(next: string) {
  const me = await getMe();
  if (!me) redirect(`/login?next=${encodeURIComponent(next)}`);
  return me;
}

/** The token for an API call on behalf of the signed-in user. */
export async function requireToken() {
  const token = await getAccessToken();
  if (!token) redirect("/login");
  return token;
}
