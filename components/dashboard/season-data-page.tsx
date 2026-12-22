import type { ReactNode } from "react";
import { ArrowLeft, Database, RefreshCw } from "lucide-react";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import type { SeasonLoad } from "@/lib/season-data";
import { seasonHref } from "@/lib/season.mjs";

type Column<T> = {
  label: string;
  render: (row: T) => ReactNode;
  className?: string;
};

type SeasonDataPageProps<T> = {
  title: string;
  season: string;
  subtitle: string;
  data: SeasonLoad<T>;
  columns: Column<T>[];
  emptyMessage: string;
};

function TeamColor({ color }: { color: string | null }) {
  return (
    <span
      aria-hidden="true"
      className="inline-block h-4 w-[3px] shrink-0 rounded-full bg-zinc-700"
      style={color ? { backgroundColor: color } : undefined}
    />
  );
}

export function TeamColorMark({ color }: { color: string | null }) {
  return <TeamColor color={color} />;
}

function formatDate(date: string | null) {
  if (!date) return "TBC";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

export function RaceDate({ date }: { date: string | null }) {
  return <>{formatDate(date)}</>;
}

export function SeasonDataPage<T>({
  title,
  season,
  subtitle,
  data,
  columns,
  emptyMessage,
}: SeasonDataPageProps<T>) {
  const headerStatus =
    data.status === "ready"
      ? "Synced data"
      : data.status === "empty"
        ? "Awaiting sync"
        : "Database unavailable";

  return (
    <DashboardShell
      dataLabel={headerStatus}
      pageTitle={title}
      season={season}
    >
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ff4038]">
              Season {season} · data center
            </p>
            <h1 className="mt-1.5 text-[26px] font-semibold tracking-[-0.04em] text-zinc-50 sm:text-[30px]">
              {title}
            </h1>
            <p className="mt-1 text-[12px] text-zinc-500">{subtitle}</p>
          </div>
          {data.status === "ready" && (
            <span className="rounded-full border border-emerald-400/15 bg-emerald-400/[0.05] px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-emerald-300/80">
              {data.rows.length.toLocaleString()} records
            </span>
          )}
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
              {emptyMessage} Configure <code>CRON_SECRET</code> and TiDB in
              <code> .env.local</code>, then send a POST request to{" "}
              <code>/api/sync</code> with <code>{`{"season":"${season}"}`}</code>{" "}
              and an <code>Authorization: Bearer …</code> header.
            </p>
            <Link
              className="mt-6 inline-flex items-center gap-2 text-[11px] font-semibold text-zinc-300 transition-colors hover:text-white"
              href={seasonHref("/", season)}
            >
              <ArrowLeft size={14} />
              Back to Home
            </Link>
          </section>
        ) : (
          <section className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#101318]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left">
                <thead>
                  <tr className="border-b border-white/[0.06] text-[9px] font-semibold uppercase tracking-[0.15em] text-zinc-600">
                    {columns.map((column) => (
                      <th
                        className={`px-5 py-3.5 font-semibold ${column.className ?? ""}`}
                        key={column.label}
                      >
                        {column.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {data.rows.map((row, index) => (
                    <tr
                      className="border-b border-white/[0.035] last:border-0 hover:bg-white/[0.018]"
                      key={index}
                    >
                      {columns.map((column) => (
                        <td
                          className={`px-5 py-3.5 text-[11px] text-zinc-300 ${column.className ?? ""}`}
                          key={column.label}
                        >
                          {column.render(row)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </DashboardShell>
  );
}
