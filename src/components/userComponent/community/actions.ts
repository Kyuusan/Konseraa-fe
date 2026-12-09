"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { apiRequest } from "@/lib/api/client";
import { getAccessToken } from "@/lib/auth/session";
import { type EventQuestion, EventQuestionSchema, QuestionFormSchema, type ReportForm, ReportFormSchema } from "@/types/community";

export type CommunityResult<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const SIGNED_OUT = { ok: false, error: "Sign in to continue." } as const;

function failure(result: { status: number; message: string }, fallback: string): CommunityResult<never> {
  if (result.status === 0 || result.status === 429 || result.status >= 500) return { ok: false, error: result.message };
  if (result.status === 409)
    return {
      ok: false,
      error: "You already reported this. An admin will look at it.",
    };
  if (result.status === 404) return { ok: false, error: "This no longer exists. Refresh the page." };
  return { ok: false, error: fallback };
}

/** POST /community/events/{key}/questions: a question, or an answer when parentId is set. */
export async function askQuestionAction(slug: string, body: string, parentId?: string): Promise<CommunityResult<EventQuestion[]>> {
  const parsed = QuestionFormSchema.safeParse({ body });
  if (!parsed.success)
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Check your message.",
    };
  if (parentId !== undefined && !z.uuid().safeParse(parentId).success) return { ok: false, error: "Refresh the page and try again." };
  const token = await getAccessToken();
  if (!token) return SIGNED_OUT;

  const result = await apiRequest(`/community/events/${encodeURIComponent(slug)}/questions`, {
    method: "POST",
    token,
    body: { body: parsed.data.body, parent_id: parentId },
    schema: EventQuestionSchema.array(),
  });
  if (!result.ok) return failure(result, "We couldn't post that. Try again.");
  revalidatePath(`/events/${slug}`);
  return { ok: true, data: result.data };
}

/** DELETE /community/questions/{id}: only the author (or an admin) may delete. */
export async function deleteQuestionAction(slug: string, id: string): Promise<CommunityResult> {
  if (!z.uuid().safeParse(id).success) return { ok: false, error: "Refresh the page and try again." };
  const token = await getAccessToken();
  if (!token) return SIGNED_OUT;
  const result = await apiRequest(`/community/questions/${id}`, {
    method: "DELETE",
    token,
    schema: z.unknown(),
  });
  if (!result.ok) return failure(result, "We couldn't delete that. Try again.");
  revalidatePath(`/events/${slug}`);
  return { ok: true, data: undefined };
}

/** POST /community/reports: a review or Q&A post, an event, or a complaint about one's own order. */
export async function reportAction(report: ReportForm): Promise<CommunityResult> {
  const parsed = ReportFormSchema.safeParse(report);
  if (!parsed.success)
    return {
      ok: false,
      error: parsed.error.issues[0]?.message ?? "Check the details.",
    };
  const token = await getAccessToken();
  if (!token) return SIGNED_OUT;
  const result = await apiRequest("/community/reports", {
    method: "POST",
    token,
    body: { ...parsed.data, details: parsed.data.details || undefined },
    schema: z.unknown(),
  });
  if (!result.ok) return failure(result, "We couldn't send your report. Try again.");
  return { ok: true, data: undefined };
}
