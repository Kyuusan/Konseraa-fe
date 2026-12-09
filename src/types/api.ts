import { z } from "zod";

/** Every konsera-backend response: helpers.APIResponse (no pagination meta). */
export const ApiEnvelopeSchema = z.object({
  success: z.boolean(),
  message: z.string(),
  data: z.unknown().optional(),
  error: z.unknown().optional(),
});

export type ApiResult<T> =
  | { ok: true; data: T; message: string }
  /** status 0: the backend could not be reached. */
  | { ok: false; status: number; message: string };
