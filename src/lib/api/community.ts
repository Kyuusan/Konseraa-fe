import "server-only";
import { getAccessToken } from "@/lib/auth/session";
import { type EventQuestion, EventQuestionSchema } from "@/types/community";
import { apiRequest } from "./client";

const QuestionList = EventQuestionSchema.array()
  .nullable()
  .transform((value) => value ?? []);

/**
 * Q&A of a public event. Signed in, the backend marks the viewer's own posts
 * (is_mine) so they can delete them; visitors get the public list.
 */
export async function getEventQuestions(slug: string): Promise<EventQuestion[]> {
  const token = await getAccessToken();
  const key = encodeURIComponent(slug);
  const result = token
    ? await apiRequest(`/community/events/${key}/questions`, {
        token,
        schema: QuestionList,
      })
    : await apiRequest(`/catalog/events/${key}/questions`, {
        schema: QuestionList,
      });
  return result.ok ? result.data : [];
}
