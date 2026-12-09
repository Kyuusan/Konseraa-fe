import "server-only";
import { unstable_rethrow } from "next/navigation";
import type { z } from "zod";
import { ApiEnvelopeSchema, type ApiResult } from "@/types/api";

// The one place that talks to konsera-backend. It runs on the server only (Server
// Actions, Server Components), so the JWT never reaches browser JavaScript and the
// backend needs no CORS entry for the web app.

const UNREACHABLE = "We can't reach Konsera right now. Check your connection and try again.";
const TOO_MANY = "Too many attempts. Wait a minute and try again.";
const UNEXPECTED = "Something went wrong on our side. Try again in a moment.";
const MAINTENANCE = "Konsera is down for maintenance. Try again in a little while.";

type RequestOptions<T extends z.ZodType> = {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  /** Sent as JSON. */
  body?: unknown;
  /** Sent as multipart/form-data (file uploads) instead of `body`. */
  form?: FormData;
  token?: string;
  /** Shape of `data` on success. */
  schema: T;
};

function baseUrl() {
  const url = process.env.KONSERA_API_URL;
  if (!url) throw new Error("KONSERA_API_URL is not set. Add it to .env.local (e.g. http://localhost:8080).");
  return url.replace(/\/+$/, "");
}

/** The backend prefixes its messages with "[ERROR] "; strip it so callers can match on the text. */
const cleanMessage = (message: string) => message.replace(/^\[ERROR\]\s*/i, "").trim();

export async function apiRequest<T extends z.ZodType>(
  path: string,
  { method = "GET", body, form, token, schema }: RequestOptions<T>,
): Promise<ApiResult<z.infer<T>>> {
  let response: Response;
  try {
    response = await fetch(`${baseUrl()}${path}`, {
      method,
      cache: "no-store",
      headers: {
        Accept: "application/json",
        // fetch sets the multipart boundary itself.
        ...(body === undefined || form ? {} : { "Content-Type": "application/json" }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: form ?? (body === undefined ? undefined : JSON.stringify(body)),
    });
  } catch (error) {
    // Next.js signals (dynamic rendering, redirects) travel as errors: let them through.
    unstable_rethrow(error);
    console.error(`[api] ${method} ${path} failed`, error);
    return { ok: false, status: 0, message: UNREACHABLE };
  }

  if (response.status === 429) return { ok: false, status: 429, message: TOO_MANY };

  // Some deletes answer 204 No Content: success with nothing to read.
  if (response.status === 204) {
    const empty = schema.safeParse(undefined);
    if (empty.success) return { ok: true, data: empty.data, message: "" };
    console.error(`[api] ${method} ${path} returned 204 but data was expected`);
    return { ok: false, status: 502, message: UNEXPECTED };
  }

  const json: unknown = await response.json().catch(() => null);
  const envelope = ApiEnvelopeSchema.safeParse(json);
  if (!envelope.success) {
    console.error(`[api] ${method} ${path} returned ${response.status} without the API envelope`);
    return { ok: false, status: response.status, message: UNEXPECTED };
  }

  if (!response.ok || !envelope.data.success) {
    // 5xx messages are internal errors from the backend; never show them as they are.
    if (response.status >= 500) {
      console.error(`[api] ${method} ${path} returned ${response.status}: ${envelope.data.message}`);
      return { ok: false, status: response.status, message: response.status === 503 ? MAINTENANCE : UNEXPECTED };
    }
    return { ok: false, status: response.status, message: cleanMessage(envelope.data.message) };
  }

  const data = schema.safeParse(envelope.data.data);
  if (!data.success) {
    console.error(`[api] ${method} ${path} returned data that does not match the schema`, data.error.issues);
    return { ok: false, status: 502, message: UNEXPECTED };
  }
  return { ok: true, data: data.data, message: envelope.data.message };
}

