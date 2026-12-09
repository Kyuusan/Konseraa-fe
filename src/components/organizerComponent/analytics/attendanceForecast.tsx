import { formatNumber } from "@/lib/format";
import type { AttendanceForecast as Forecast } from "@/types/analytics";

// PRD §3B "attendance prediction": tickets sold × the share of ticket holders who
// actually came to the organizer's finished events. Worked out by the backend.
export function AttendanceForecast({ forecast }: { forecast: Forecast | null }) {
  if (!forecast || forecast.expected_attendance === null || forecast.show_up_percent === null) {
    return (
      <p className="rounded-[20px] bg-bg-surface p-5 text-sm text-text-primary/70">
        Not enough history yet. The forecast appears once one of your shows with sold tickets has ended.
      </p>
    );
  }

  return (
    <div className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-[20px] bg-bg-surface p-5">
        <p className="text-xs font-semibold tracking-widest text-text-muted uppercase">Expected to attend</p>
        <p className="mt-2 font-heading text-3xl font-bold text-accent-lime tabular-nums">{formatNumber(forecast.expected_attendance)}</p>
        <p className="mt-1 text-sm text-text-primary/70">of {formatNumber(forecast.tickets_sold)} tickets sold</p>
      </div>
      <div className="rounded-[20px] bg-bg-surface p-5">
        <p className="text-xs font-semibold tracking-widest text-text-muted uppercase">Show-up rate</p>
        <p className="mt-2 font-heading text-3xl font-bold tabular-nums">{forecast.show_up_percent}%</p>
        <p className="mt-1 text-sm text-text-primary/70">at your past shows</p>
      </div>
      <div className="rounded-[20px] bg-bg-surface p-5">
        <p className="text-xs font-semibold tracking-widest text-text-muted uppercase">Based on</p>
        <p className="mt-2 font-heading text-3xl font-bold tabular-nums">{formatNumber(forecast.history_tickets)}</p>
        <p className="mt-1 text-sm text-text-primary/70">tickets from past shows</p>
      </div>
    </div>
  );
}
