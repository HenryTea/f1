import { Database, RefreshCw } from "lucide-react";
import type { ReactNode } from "react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import type { SeasonLoad } from "@/lib/season-data";

type AnalyticsPageProps<T> = {
  title: string;
  season: string;
  subtitle: string;
  data: SeasonLoad<T>;
  emptyMessage: string;
  children: ReactNode;
};

export function AnalyticsPage<T>({
  title,
  season,
  subtitle,
  data,
  emptyMessage,
  children,
}: AnalyticsPageProps<T>) {
  const statusLabel =
    data.status === "ready"
      ? "Synced data"
      : data.status === "empty"
        ? "Awaiting sync"
        : "Database unavailable";

  return (
    <DashboardShell dataLabel={statusLabel} pageTitle={title} season={season}>
      <div className="space-y-6">
        <header>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ff4038]">
            Season {season} · data center
          </p>
          <h1 className="mt-1.5 text-[26px] font-semibold tracking-[-0.04em] text-zinc-50 sm:text-[30px]">
            {title}
          </h1>
          <p className="mt-1 text-[12px] text-zinc-500">{subtitle}</p>
        </header>

        {data.status === "unavailable" ? (
          <section className="rounded-xl border border-rose-400/15 bg-[#101318] p-6 sm:p-8">
            <span className="grid h-10 w-10 place-items-center rounded-lg border border-rose-400/15 bg-rose-400/[0.06] text-rose-300">
              <Database size={18} />
            </span>
            <h2 className="mt-5 text-[15px] font-semibold text-zinc-100">
              Could not connect to the season database
            </h2>
            <p className="mt-2 max-w-2xl text-[12px] leading-6 text-zinc-500">
              Check the TiDB connection settings in <code>.env.local</code> and
              confirm that <code>schema.sql</code> has been applied. The
              database error was logged by the server.
            </p>
          </section>
        ) : data.status === "empty" ? (
          <section className="rounded-xl border border-white/[0.07] bg-[#101318] p-6 sm:p-8">
            <span className="grid h-10 w-10 place-items-center rounded-lg border border-amber-400/15 bg-amber-400/[0.06] text-amber-300">
              <RefreshCw size={18} />
            </span>
            <h2 className="mt-5 text-[15px] font-semibold text-zinc-100">
              No synced data for {season}
            </h2>
            <p className="mt-2 max-w-2xl text-[12px] leading-6 text-zinc-500">
              {emptyMessage} Run <code>npm run sync -- --season {season}</code>{" "}
              after configuring TiDB in <code>.env.local</code>.
            </p>
          </section>
        ) : (
          children
        )}
      </div>
    </DashboardShell>
  );
}
