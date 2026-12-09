import { redirect } from "next/navigation";
import { requireMe } from "@/lib/auth/currentUser";

/** For organizer tool pages: anyone not yet approved is sent back to the onboarding page. */
export async function requireApprovedOrganizer() {
  const me = await requireMe("/organizer");
  if (me.organizer?.verification_status !== "approved") redirect("/organizer");
  return { me, organizer: me.organizer };
}
