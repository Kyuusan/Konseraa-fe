"use client";

import { useState, useTransition } from "react";
import { deletePromoAction, setPromoActiveAction } from "@/app/(main)/organizer/promos/actions";
import { Tabs, TabsContent, TabsContents, TabsList, TabsTrigger } from "@/components/animate-ui/components/radix/tabs";
import type { Promo } from "@/types/promo";
import { PROMO_FILTERS } from "./promoFormat";
import { PromoTable } from "./promoTable";

interface PromoListProps {
  promos: Promo[];
  eventTitles: Record<string, string>;
}

// Turning a code on/off and deleting go to /promo-codes; the backend works out the new status.
export function PromoList({ promos: initialPromos, eventTitles }: PromoListProps) {
  const [promos, setPromos] = useState(initialPromos);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [, startSaving] = useTransition();

  function handleCopy(promo: Promo) {
    void navigator.clipboard?.writeText(promo.code);
    setCopiedId(promo.id);
    setTimeout(() => setCopiedId((current) => (current === promo.id ? null : current)), 2000);
  }

  function handleToggle(promo: Promo) {
    setError(null);
    startSaving(async () => {
      const answer = await setPromoActiveAction(promo.id, !promo.is_active);
      if (answer.ok) setPromos((current) => current.map((item) => (item.id === promo.id ? answer.data : item)));
      else setError(answer.error);
    });
  }

  function handleDelete(promo: Promo) {
    setError(null);
    startSaving(async () => {
      const answer = await deletePromoAction(promo.id);
      if (answer.ok) setPromos((current) => current.filter((item) => item.id !== promo.id));
      else setError(answer.error);
    });
  }

  const groups = PROMO_FILTERS.map((filter) => ({
    ...filter,
    promos: filter.statuses === null ? promos : promos.filter((promo) => filter.statuses.some((status) => status === promo.status)),
  }));

  const tableProps = {
    eventTitles,
    copiedId,
    onCopy: handleCopy,
    onToggle: handleToggle,
    onDelete: handleDelete,
  };

  return (
    <>
    {error && (
      <p role="alert" className="mb-4 rounded-2xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">
        {error}
      </p>
    )}
    <Tabs defaultValue="all" className="gap-6">
      <div className="-mx-3 overflow-x-auto px-3 scrollbar-none sm:mx-0 sm:px-0">
        <TabsList className="h-11 w-max rounded-full bg-bg-surface p-1">
          {groups.map((group) => (
            <TabsTrigger key={group.value} value={group.value} className="rounded-full px-4">
              {group.label} ({group.promos.length})
            </TabsTrigger>
          ))}
        </TabsList>
      </div>
      <TabsContents>
        {groups.map((group) => (
          <TabsContent key={group.value} value={group.value}>
            <PromoTable promos={group.promos} {...tableProps} />
          </TabsContent>
        ))}
      </TabsContents>
    </Tabs>
    </>
  );
}
