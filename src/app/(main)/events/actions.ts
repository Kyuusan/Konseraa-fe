"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { apiRequest } from "@/lib/api/client";
import { getAccessToken } from "@/lib/auth/session";
import { MAX_REVIEW_PHOTOS, ReviewFormSchema } from "@/types/event";

export type CreateReviewResult = { ok: true; id: string; photo_urls: string[] } | { ok: false; error: string };

const MAX_BYTES = 5 * 1024 * 1024;
const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"];
const ReviewApiSchema = z.object({ id: z.uuid(), photo_urls: z.array(z.string()).nullish() });

/**
 * POST /community/reviews, then the photos to /community/reviews/{id}/photos. The
 * backend checks the check-in, that every session ended, and one review per order.
 */
export async function createReviewAction(formData: FormData): Promise<CreateReviewResult> {
  const ids = z.object({ event_id: z.uuid(), booking_id: z.uuid() }).safeParse({
    event_id: formData.get("event_id"),
    booking_id: formData.get("booking_id"),
  });
  const photos = formData.getAll("photos").filter((value): value is File => value instanceof File && value.size > 0);
  const review = ReviewFormSchema.safeParse({
    rating: Number(formData.get("rating")),
    comment: formData.get("comment"),
    photo_urls: photos.map((photo) => photo.name),
  });
  if (!ids.success || !review.success) return { ok: false, error: "Check your rating and review." };
  if (photos.length > MAX_REVIEW_PHOTOS || photos.some((photo) => photo.size > MAX_BYTES || !PHOTO_TYPES.includes(photo.type))) {
    return { ok: false, error: `Use up to ${MAX_REVIEW_PHOTOS} JPG, PNG or WebP photos of 5 MB each.` };
  }
  const token = await getAccessToken();
  if (!token) return { ok: false, error: "Your session ended. Sign in again." };

  const created = await apiRequest("/community/reviews", {
    method: "POST",
    token,
    body: { ...ids.data, rating: review.data.rating, comment: review.data.comment },
    schema: ReviewApiSchema,
  });
  if (!created.ok) {
    if (created.status === 0 || created.status === 429 || created.status >= 500) return { ok: false, error: created.message };
    if (/already/i.test(created.message)) return { ok: false, error: "You already reviewed this show." };
    if (/check|attend|ended|not finished/i.test(created.message)) {
      return { ok: false, error: "Reviews open after the show ends, for fans who checked in." };
    }
    return { ok: false, error: "We couldn't post your review. Try again." };
  }

  let photoUrls: string[] = [];
  if (photos.length > 0) {
    const form = new FormData();
    for (const photo of photos) form.append("files", photo, photo.name);
    const uploaded = await apiRequest(`/community/reviews/${created.data.id}/photos`, {
      method: "POST",
      token,
      form,
      schema: ReviewApiSchema,
    });
    if (!uploaded.ok) return { ok: false, error: "Your review was posted, but the photos couldn't be uploaded." };
    photoUrls = uploaded.data.photo_urls ?? [];
  }

  revalidatePath("/events", "layout");
  return { ok: true, id: created.data.id, photo_urls: photoUrls };
}
