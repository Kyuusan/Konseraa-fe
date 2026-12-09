import { redirect } from "next/navigation";
import { getMe, homeFor, isGatekeeper } from "@/lib/auth/currentUser";

/** The gate area is only for signed-in, active gatekeepers. */
export async function requireGatekeeper() {
  const me = await getMe();
  if (!me) redirect("/login?next=/gate");
  if (!isGatekeeper(me)) redirect(homeFor(me.roles));
  return me;
}

/** Scanning pages: a gatekeeper still on the organizer's temporary password sets their own first. */
export async function requireReadyGatekeeper() {
  const me = await requireGatekeeper();
  if (me.must_change_password) redirect("/gate/profile");
  return me;
}
