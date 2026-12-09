import { getAccessToken } from "@/lib/auth/session";

// GET /orders/{code}/invoice on konsera-backend renders the PDF for the buyer
// who owns the order. This route forwards the signed-in user's token from the
// httpOnly cookie and passes the file through without caching it.

const BOOKING_CODE = /^[\w-]{1,64}$/;

export async function GET(_request: Request, { params }: { params: Promise<{ bookingCode: string }> }) {
  const { bookingCode } = await params;
  if (!BOOKING_CODE.test(bookingCode)) return new Response("Not found", { status: 404 });

  const token = await getAccessToken();
  if (!token) return new Response("Sign in to download this invoice.", { status: 401 });

  const base = process.env.KONSERA_API_URL?.replace(/\/+$/, "");
  if (!base) return new Response("The API is not configured.", { status: 500 });

  let upstream: Response;
  try {
    upstream = await fetch(`${base}/orders/${encodeURIComponent(bookingCode)}/invoice`, {
      cache: "no-store",
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    return new Response("We can't reach Konsera right now.", { status: 502 });
  }
  if (!upstream.ok || !upstream.body) {
    if (upstream.status === 404) return new Response("This order doesn't exist.", { status: 404 });
    if (upstream.status === 409) return new Response("The invoice is ready once the order is paid.", { status: 409 });
    return new Response("We couldn't make the invoice. Try again in a moment.", { status: 502 });
  }

  return new Response(upstream.body, {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="konsera-invoice-${bookingCode}.pdf"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
