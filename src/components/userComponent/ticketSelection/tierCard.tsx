import { Repeat } from "lucide-react";
import type { SaleState } from "@/lib/api/catalog";
import { TIER_TYPE_LABELS } from "@/lib/constants";
import { formatDateTime, formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { TicketTier } from "@/types/event";
import { QuantityStepper } from "../shared/quantityStepper";

/** Below this, the remaining quota is shown so buyers know it is running out. */
const LOW_QUOTA = 50;

interface TierCardProps {
  tier: TicketTier;
  sale: SaleState;
  timeZone: string;
  quantity: number;
  max: number;
  onChange: (quantity: number) => void;
}

function availability(tier: TicketTier, sale: SaleState, timeZone: string) {
  if (sale.state === "upcoming") return `Sales open ${formatDateTime(sale.opensAt, timeZone)}`;
  if (sale.state === "ended") return "Sales ended";
  if (tier.available_quota === 0) return "Sold out";
  const left = tier.available_quota <= LOW_QUOTA ? ` · ${tier.available_quota} left` : "";
  const closes = tier.sale_end_at ? ` · Sales close ${formatDateTime(tier.sale_end_at, timeZone)}` : "";
  return `Up to ${tier.max_per_transaction} per order${left}${closes}`;
}

export function TierCard({ tier, sale, timeZone, quantity, max, onChange }: TierCardProps) {
  const buyable = sale.state === "open" && tier.available_quota > 0;

  return (
    <li
      className={cn(
        "flex flex-wrap items-center justify-between gap-4 rounded-[20px] border bg-bg-surface p-5 transition-colors",
        quantity > 0 ? "border-accent-lime" : "border-transparent",
        !buyable && "opacity-60",
      )}
    >
      <div className="min-w-0 space-y-1">
        <p className="flex flex-wrap items-center gap-2 text-xs font-semibold tracking-widest text-text-muted uppercase">
          {TIER_TYPE_LABELS[tier.tier_type]}
          {tier.allow_reentry && (
            <span className="inline-flex items-center gap-1 rounded-full bg-accent-lime px-2 py-0.5 tracking-normal text-bg-base normal-case">
              <Repeat className="size-3" aria-hidden="true" />
              Multi-entry pass
            </span>
          )}
        </p>
        <p className="font-heading text-xl font-semibold">{tier.name}</p>
        <p className="text-sm text-text-muted">{availability(tier, sale, timeZone)}</p>
        {tier.allow_reentry && <p className="text-xs text-text-muted">You can leave and come back in during the show.</p>}
      </div>
      <div className="flex items-center gap-6">
        <p className="font-heading text-xl font-semibold">{formatPrice(tier.price)}</p>
        {buyable && <QuantityStepper value={quantity} max={max} onChange={onChange} label={tier.name} />}
      </div>
    </li>
  );
}
