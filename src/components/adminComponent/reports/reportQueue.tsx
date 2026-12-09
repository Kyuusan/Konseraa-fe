"use client";

import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/animate-ui/components/buttons/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/animate-ui/components/radix/tabs";
import { OptionSelect } from "@/components/organizerComponent/shared/optionSelect";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/tableBase";
import { EmptyState } from "@/components/userComponent/shared/emptyState";
import { formatDateTime } from "@/lib/format";
import { type ContentReport, REPORT_REASON_LABELS, REPORT_TARGETS, type ReportTarget } from "@/types/community";
import { ADMIN_TIME_ZONE } from "../dashboard/reviewQueueCard";
import { ReportDecisionDialog } from "./reportDecisionDialog";

const TARGET_LABELS: Record<ReportTarget, string> = {
  review: "Review",
  question: "Q&A post",
  event: "Event",
  booking: "Order",
};

const STATUS_TABS = [
  { value: "open", label: "Open" },
  { value: "closed", label: "Handled" },
] as const;

function Subject({ report }: { report: ContentReport }) {
  return (
    <div className="max-w-sm space-y-1">
      <p className="flex flex-wrap items-center gap-2">
        <Badge className="bg-bg-surface-2 text-text-muted">{TARGET_LABELS[report.target_type]}</Badge>
        {report.target_visible === false && <Badge className="bg-warning text-bg-base">Hidden</Badge>}
      </p>
      {report.event_title &&
        (report.event_slug ? (
          <Link href={`/events/${report.event_slug}`} target="_blank" className="font-semibold hover:text-accent-lime hover:underline">
            {report.event_title}
          </Link>
        ) : (
          <p className="font-semibold">{report.event_title}</p>
        ))}
      {report.booking_code && <p className="font-mono text-xs text-text-primary/70">{report.booking_code}</p>}
      {report.target_text && <p className="line-clamp-2 text-sm text-text-primary/80">{report.target_text}</p>}
    </div>
  );
}

// Reports from fans (reviews, Q&A posts, events) and buyers (their own orders), PRD §3G.
export function ReportQueue({ reports: initial }: { reports: ContentReport[] }) {
  const [reports, setReports] = useState(initial);
  const [tab, setTab] = useState<(typeof STATUS_TABS)[number]["value"]>("open");
  const [kind, setKind] = useState<ReportTarget | "all">("all");
  const [handling, setHandling] = useState<ContentReport | null>(null);

  const shown = reports.filter(
    (report) => (tab === "open" ? report.status === "open" : report.status !== "open") && (kind === "all" || report.target_type === kind),
  );

  function decided(id: string, status: "resolved" | "dismissed", hidden: boolean) {
    const target = reports.find((report) => report.id === id);
    setReports((list) =>
      list.map((report) => {
        if (report.id === id) return { ...report, status, target_visible: hidden ? false : report.target_visible };
        // Hiding closes the other open reports on the same post (the backend does the same).
        if (hidden && target && report.target_id === target.target_id && report.status === "open")
          return { ...report, status: "resolved", target_visible: false };
        return report;
      }),
    );
    setHandling(null);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Tabs value={tab} onValueChange={(value) => setTab(value === "closed" ? "closed" : "open")}>
          <TabsList className="h-11 rounded-full bg-bg-surface p-1">
            {STATUS_TABS.map((item) => (
              <TabsTrigger key={item.value} value={item.value} className="rounded-full px-5">
                {item.label} ({reports.filter((report) => (item.value === "open") === (report.status === "open")).length})
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
        <div className="sm:w-52">
          <OptionSelect
            id="report-kind"
            value={kind}
            options={[{ value: "all", label: "Everything" }, ...REPORT_TARGETS.map((value) => ({ value, label: TARGET_LABELS[value] }))]}
            onChange={setKind}
          />
        </div>
      </div>

      {shown.length === 0 ? (
        <EmptyState
          title={tab === "open" ? "No open reports" : "Nothing handled yet"}
          description={tab === "open" ? "Reports from fans and buyers show up here." : "Resolved and dismissed reports show up here."}
        />
      ) : (
        <div className="overflow-x-auto rounded-[20px] bg-bg-surface">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Reported</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead>By</TableHead>
                <TableHead>Sent</TableHead>
                <TableHead className="text-right">{tab === "open" ? "Action" : "Outcome"}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {shown.map((report) => (
                <TableRow key={report.id} className="align-top">
                  <TableCell>
                    <Subject report={report} />
                  </TableCell>
                  <TableCell className="max-w-xs">
                    <p className="font-medium">{REPORT_REASON_LABELS[report.reason]}</p>
                    {report.details && <p className="mt-1 text-sm whitespace-pre-line text-text-primary/70">{report.details}</p>}
                  </TableCell>
                  <TableCell>
                    <p className="font-medium">{report.reporter_name}</p>
                    <p className="text-xs text-text-primary/60">{report.reporter_email}</p>
                  </TableCell>
                  <TableCell className="whitespace-nowrap text-sm text-text-primary/70">
                    {formatDateTime(report.created_at, ADMIN_TIME_ZONE)}
                  </TableCell>
                  <TableCell className="text-right">
                    {report.status === "open" ? (
                      <Button variant="outline" hoverScale={1.02} onClick={() => setHandling(report)} className="h-9 rounded-full px-4">
                        Handle
                      </Button>
                    ) : (
                      <div className="space-y-1">
                        <Badge className={report.status === "resolved" ? "bg-accent-lime text-bg-base" : "bg-bg-surface-2 text-text-muted"}>
                          {report.status === "resolved" ? "Resolved" : "Dismissed"}
                        </Badge>
                        {report.resolution_note && <p className="max-w-56 text-xs text-text-primary/60">{report.resolution_note}</p>}
                      </div>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <ReportDecisionDialog report={handling} onClose={() => setHandling(null)} onDecided={decided} />
    </div>
  );
}
