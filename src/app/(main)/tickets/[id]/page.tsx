import { notFound } from "next/navigation";
import { ETicketView } from "@/components/userComponent/eTicket/eTicketView";
import { ButtonLink } from "@/components/userComponent/shared/buttonLink";
import { PageHeader } from "@/components/userComponent/shared/pageHeader";
import { getTicket, getTicketQr } from "@/lib/api/tickets";
import { accountOf, requireMe } from "@/lib/auth/currentUser";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = accountOf(await requireMe("/tickets"));
  const ticket = await getTicket(id);
  if (!ticket) notFound();
  const qr = ticket.status === "issued" && !ticket.on_hold ? await getTicketQr(ticket.id) : null;

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="E-ticket"
        title={ticket.event_title}
        actions={
          <ButtonLink href="/tickets" variant="outline" hoverScale={1} className="rounded-full">All tickets</ButtonLink>
        }
      />
      <ETicketView ticket={ticket} initialQr={qr} ownerEmail={user.email} />
    </div>
  );
}
