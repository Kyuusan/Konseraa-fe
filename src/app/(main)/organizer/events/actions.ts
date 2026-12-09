"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { apiRequest } from "@/lib/api/client";
import { getAccessToken } from "@/lib/auth/session";
import { EventBasicsFormSchema } from "@/types/eventForm";

export type EventContentResult = { ok: true } | { ok: false; error: string };

const MAX_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

/**
 * A live event's page: only the description and the banner may change (agreed rule).
 * PUT /events/{id} for the text, POST /events/{id}/images for the banner.
 */
export async function updateEventContentAction(formData: FormData): Promise<EventContentResult> {
  const eventId = z.uuid().safeParse(formData.get("event_id"));
  const description = EventBasicsFormSchema.shape.description.safeParse(formData.get("description"));
  if (!eventId.success) return { ok: false, error: "Unknown event." };
  if (!description.success) return { ok: false, error: description.error.issues[0]?.message ?? "Check the description." };

  const banner = formData.get("banner");
  const file = banner instanceof File && banner.size > 0 ? banner : null;
  if (file && (file.size > MAX_BYTES || !IMAGE_TYPES.includes(file.type))) {
    return { ok: false, error: "Use a JPG, PNG or WebP image up to 5 MB." };
  }

  const token = await getAccessToken();
  if (!token) return { ok: false, error: "Your session ended. Sign in again." };

  const id = eventId.data;
  const text = await apiRequest(`/events/${id}`, {
    method: "PUT",
    token,
    body: { description: description.data },
    schema: z.unknown(),
  });
  if (!text.ok) return { ok: false, error: text.status >= 500 || text.status === 0 ? text.message : "We couldn't save the description." };

  if (file) {
    const form = new FormData();
    form.set("banner", file, file.name);
    const upload = await apiRequest(`/events/${id}/images`, { method: "POST", token, form, schema: z.unknown() });
    if (!upload.ok) return { ok: false, error: "The description was saved, but the banner couldn't be uploaded. Try again." };
  }

  revalidatePath("/organizer/events", "layout");
  return { ok: true };
}
