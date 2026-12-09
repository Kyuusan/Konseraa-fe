"use client";

import type { ReactNode } from "react";
import { Tabs, TabsContent, TabsContents, TabsList, TabsTrigger } from "@/components/animate-ui/components/radix/tabs";

interface EventTabsProps {
  description: string;
  lineup: ReactNode;
  reviews: ReactNode;
  questions: ReactNode;
  /** From ?tab=, e.g. links from a review reminder. */
  initialTab?: "description" | "lineup" | "reviews" | "qa";
}

export function EventTabs({ description, lineup, reviews, questions, initialTab = "description" }: EventTabsProps) {
  return (
    <Tabs defaultValue={initialTab} className="gap-6">
      <TabsList className="h-11 w-full rounded-full bg-bg-surface p-1 sm:w-fit">
        <TabsTrigger value="description" className="rounded-full px-3 sm:px-5">Description</TabsTrigger>
        <TabsTrigger value="lineup" className="rounded-full px-3 sm:px-5">Line-up</TabsTrigger>
        <TabsTrigger value="reviews" className="rounded-full px-3 sm:px-5">Reviews</TabsTrigger>
        <TabsTrigger value="qa" className="rounded-full px-3 sm:px-5">Q&amp;A</TabsTrigger>
      </TabsList>
      <TabsContents>
        <TabsContent value="description">
          <p className="max-w-2xl leading-relaxed text-text-primary/90">{description}</p>
        </TabsContent>
        <TabsContent value="lineup">{lineup}</TabsContent>
        <TabsContent value="reviews">{reviews}</TabsContent>
        <TabsContent value="qa">{questions}</TabsContent>
      </TabsContents>
    </Tabs>
  );
}
