import { z } from "zod";
import { getAccessToken } from "@/lib/auth/session";

// KTP, NIB and event permits are private in konsera-backend: only the owning
// organizer or an admin may download them, with their token. The backend's
// document_url is "/private-documents/{id}", so the same path here forwards the
// signed-in user's token and passes the file through without caching it.

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) return new Response("Not found", { status: 404 });

  const token = await getAccessToken();
  if (!token) return new Response("Sign in to open this document.", { status: 401 });

  const base = process.env.KONSERA_API_URL?.replace(/\/+$/, "");
  if (!base) return new Response("The API is not configured.", { status: 500 });

  let upstream: Response;
  try {
    upstream = await fetch(`${base}/private-documents/${id}`, {
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    return new Response("We can't reach Konsera right now.", { status: 502 });
  }
  if (!upstream.ok || !upstream.body) {
    const status = upstream.status === 401 || upstream.status === 403 || upstream.status === 404 ? upstream.status : 502;
    return new Response(status === 502 ? "We couldn't load this document." : "You can't open this document.", { status });
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": upstream.headers.get("Content-Type") ?? "application/octet-stream",
      // Opened in a new tab rather than downloaded, so the reviewer can read it at once.
      "Content-Disposition": `inline; filename="document-${id}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
