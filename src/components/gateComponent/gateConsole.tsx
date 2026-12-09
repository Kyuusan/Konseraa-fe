"use client";

import { RefreshCw, Wifi, WifiOff } from "lucide-react";
import { type SubmitEvent, useRef, useState } from "react";
import { checkInAction } from "@/app/gate/actions";
import { Button } from "@/components/animate-ui/components/buttons/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/userComponent/shared/statusBadge";
import { useNow } from "@/hooks/use-now";
import { useOnline } from "@/hooks/use-online";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { CheckInResult } from "@/types/gatekeeper";
import { signalResult } from "./feedbackSignal";
import type { GateSession } from "./gateSessions";
import { QrScanner } from "./qrScanner";
import { type ScanFeedback, ScanResultPanel } from "./scanResultPanel";

type HistoryItem = { id: string; code: string; result: CheckInResult | "queued" | "error"; at: string };
/** A scan taken while offline, sent later with the time it was taken. */
type QueuedScan = { token: string; scanned_at: string };

/** The same QR read twice in a row by the camera within this window counts once. */
const REPEAT_MS = 3000;

export function GateConsole({ session }: { session: GateSession }) {
  const now = useNow();
  const online = useOnline();
  const [feedback, setFeedback] = useState<ScanFeedback | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [queue, setQueue] = useState<QueuedScan[]>([]);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [manualCode, setManualCode] = useState("");
  const [syncing, setSyncing] = useState(false);
  const lastScan = useRef<{ token: string; at: number } | null>(null);

  const opensAt = Date.parse(session.gate_opens_at);
  const closesAt = Date.parse(session.gate_closes_at);
  const gateOpen = now !== null && now >= opensAt && now <= closesAt;
  const time = (iso: string) => formatDateTime(iso, session.time_zone, { hour: "numeric", minute: "2-digit" });
  const record = (code: string, result: HistoryItem["result"]) =>
    setHistory((current) => [{ id: crypto.randomUUID(), code, result, at: new Date().toISOString() }, ...current].slice(0, 8));

  /** POST /check-ins. Returns false when the scan never reached the backend and may be sent again. */
  async function send(scan: QueuedScan, offline: boolean) {
    const answer = await checkInAction({
      session_id: session.id,
      qr_token: scan.token,
      ...(offline ? { scanned_at: scan.scanned_at } : {}),
    });
    if (!answer.ok) {
      setError(answer.error);
      record("Not checked", "error");
      return !answer.retry;
    }
    setError(null);
    setFeedback(answer.outcome);
    record(answer.outcome.ticket?.ticket_code ?? "Unknown code", answer.outcome.result);
    signalResult(answer.outcome.result);
    return true;
  }

  // Offline scans wait in a local queue (PRD §5.5); the backend still decides each one.
  async function processScan(raw: string) {
    const token = raw.trim();
    if (!token) return;
    const at = Date.now();
    if (lastScan.current?.token === token && at - lastScan.current.at < REPEAT_MS) return;
    lastScan.current = { token, at };

    const scan = { token, scanned_at: new Date(at).toISOString() };
    if (!online) {
      setQueue((current) => (current.some((item) => item.token === token) ? current : [...current, scan]));
      setFeedback({ queued: true });
      record("Offline scan", "queued");
      return;
    }
    await send(scan, false);
  }

  async function syncQueue() {
    setSyncing(true);
    const left: QueuedScan[] = [];
    // One at a time, oldest first, so duplicates are judged in scan order.
    for (const scan of queue) {
      if (!(await send(scan, true))) left.push(scan);
    }
    setQueue(left);
    setSyncing(false);
  }

  function handleManual(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    void processScan(manualCode);
    setManualCode("");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-semibold",
              online ? "bg-accent-lime/15 text-accent-lime" : "bg-warning/15 text-warning",
            )}
          >
            {online ? <Wifi className="size-4" aria-hidden="true" /> : <WifiOff className="size-4" aria-hidden="true" />}
            {online ? "Online" : "Offline"}
          </span>
          <span className="rounded-full bg-bg-surface px-3 py-1 text-text-primary/80">
            {queue.length} waiting to sync
          </span>
          {online && queue.length > 0 && (
            <Button size="sm" hoverScale={1} onClick={() => void syncQueue()} disabled={syncing} className="rounded-full">
              <RefreshCw aria-hidden="true" />
              {syncing ? "Syncing…" : "Sync now"}
            </Button>
          )}
        </div>

        {now !== null && !gateOpen && (
          <div className="rounded-[20px] border border-warning/40 bg-warning/10 p-4 text-sm">
            <p className="font-semibold text-warning">Gate closed</p>
            <p className="text-text-primary/80">
              {now < opensAt
                ? `Scanning opens at ${time(session.gate_opens_at)}, 2 hours before the show (${session.when}).`
                : `Scanning closed at ${time(session.gate_closes_at)}, 1 hour after the show started.`}
            </p>
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-[20px] border border-danger/40 bg-danger/10 p-4 text-sm font-medium text-danger">
            {error}
          </p>
        )}

        <QrScanner onScan={(text) => void processScan(text)} disabled={!gateOpen} />

        <form onSubmit={handleManual} className="mx-auto flex max-w-md gap-2">
          <Label htmlFor="manual-code" className="sr-only">
            QR code text
          </Label>
          <Input
            id="manual-code"
            value={manualCode}
            onChange={(event) => setManualCode(event.target.value)}
            placeholder="Or paste the QR code text"
            autoComplete="off"
            className="h-11 font-mono"
            disabled={!gateOpen}
          />
          <Button type="submit" hoverScale={1} disabled={!gateOpen || !manualCode.trim()} className="h-11 rounded-full px-5 font-semibold">
            Check
          </Button>
        </form>
      </div>

      <div className="space-y-5">
        <ScanResultPanel feedback={feedback} />
        <section aria-labelledby="history-heading" className="space-y-3 rounded-[20px] bg-bg-surface p-5">
          <h2 id="history-heading" className="font-semibold">
            Scanned on this device
          </h2>
          {history.length === 0 ? (
            <p className="text-sm text-text-primary/70">Nothing yet.</p>
          ) : (
            <ul className="divide-y divide-text-primary/10">
              {history.map((item) => (
                <li key={item.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="min-w-0">
                    <span className="block truncate font-mono font-semibold">{item.code}</span>
                    <span className="text-xs text-text-primary/70">{time(item.at)}</span>
                  </span>
                  {item.result === "queued" ? (
                    <span className="text-xs font-semibold text-text-primary/70">Waiting to sync</span>
                  ) : item.result === "error" ? (
                    <span className="text-xs font-semibold text-danger">Not sent</span>
                  ) : (
                    <StatusBadge status={item.result} />
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
