"use client";

import { FileDown } from "lucide-react";
import type { ComponentProps } from "react";
import { Button } from "@/components/animate-ui/components/buttons/button";

type InvoiceLinkProps = Pick<ComponentProps<typeof Button>, "variant" | "className"> & {
  bookingCode: string;
  label?: string;
};

/** Downloads the PDF invoice of a paid order. A plain anchor, so the file isn't prefetched like a page. */
export function InvoiceLink({ bookingCode, label = "Invoice", ...buttonProps }: InvoiceLinkProps) {
  return (
    <Button asChild hoverScale={1} {...buttonProps}>
      <a href={`/orders/${encodeURIComponent(bookingCode)}/invoice`} download>
        <FileDown aria-hidden="true" />
        {label}
      </a>
    </Button>
  );
}
