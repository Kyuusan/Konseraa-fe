import { Star } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { formatDate, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ConcertEvent } from "@/types/event";
import { FavoriteButton } from "../shared/favoriteButton";
import { Perforation } from "../shared/perforation";
import { TicketCard } from "../shared/ticketCard";

interface EventCardProps {
  event: ConcertEvent;
  className?: string;
  priority?: boolean;
}

// The heart sits next to the link, not inside it: a button can't live inside an <a>.
export function EventCard({ event, className, priority = false }: EventCardProps) {
  return (
    <div className={cn("relative", className)}>
      <Link
        href={`/events/${event.slug}`}
        className="group block h-full rounded-[20px] outline-none focus-visible:ring-2 focus-visible:ring-accent-pink"
      >
        <TicketCard className="flex h-full flex-col transition-colors duration-200 group-hover:bg-bg-surface-2">
          <div className="relative aspect-4/5 overflow-hidden">
            <Image
              src={event.poster_url}
              alt=""
              fill
              priority={priority}
              sizes="(min-width: 1280px) 22vw, (min-width: 640px) 45vw, 50vw"
              className="object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
            />
          </div>
          <Perforation className="mt-3 sm:mt-4" />
          <div className="flex flex-1 flex-col gap-1 p-3 pt-3 sm:p-5 sm:pt-4">
            <p className="truncate text-[11px] font-semibold tracking-wider text-text-muted uppercase sm:text-xs sm:tracking-widest">
              {formatDate(event.starts_at, event.venue.timezone)}
            </p>
            <h3 className="line-clamp-2 font-heading text-base leading-tight font-semibold sm:text-lg">{event.title}</h3>
            <p className="truncate text-xs text-text-muted sm:text-sm">
              {event.venue.name} · {event.venue.city}
            </p>
            <div className="mt-auto flex items-end justify-between gap-2 pt-2 sm:pt-3">
              <p className="text-xs text-text-muted sm:text-sm">
                From <span className="font-semibold text-text-primary">{formatPrice(event.min_price)}</span>
              </p>
              {event.organizer_rating !== null && (
                <p
                  className="flex shrink-0 items-center gap-1 text-xs font-semibold text-text-primary/80"
                  aria-label={`Organizer rated ${event.organizer_rating.toFixed(1)} out of 5`}
                >
                  <Star className="size-3.5 fill-accent-lime text-accent-lime" aria-hidden="true" />
                  {event.organizer_rating.toFixed(1)}
                </p>
              )}
            </div>
          </div>
        </TicketCard>
      </Link>
      <FavoriteButton eventId={event.id} eventTitle={event.title} className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3" />
    </div>
  );
}
