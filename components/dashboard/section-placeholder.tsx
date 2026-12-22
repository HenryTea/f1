import { ArrowLeft, Clock3 } from "lucide-react";
import Link from "next/link";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { seasonHref } from "@/lib/season.mjs";

type SectionPlaceholderProps = {
  phase: 3 | 4;
  season: string;
  title: string;
};

export function SectionPlaceholder({
  phase,
  season,
  title,
}: SectionPlaceholderProps) {
  return (
    <DashboardShell pageTitle={title} season={season}>
      <section className="mx-auto flex min-h-[58vh] max-w-2xl flex-col justify-center">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#ff4038]">
          Season {season} · Phase {phase}
        </p>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-zinc-100">
          {title}
        </h1>
        <div className="mt-7 rounded-xl border border-white/[0.07] bg-[#101318] p-6 sm:p-8">
          <span className="grid h-10 w-10 place-items-center rounded-lg border border-amber-400/15 bg-amber-400/[0.06] text-amber-300">
            <Clock3 size={18} />
          </span>
          <h2 className="mt-5 text-[15px] font-semibold text-zinc-100">
            This view is coming in Phase {phase}
          </h2>
          <p className="mt-2 max-w-lg text-[12px] leading-6 text-zinc-500">
            The navigation and season context are ready. This section will be
            connected to the synced TiDB season data in its implementation phase.
          </p>
          <Link
            className="mt-6 inline-flex items-center gap-2 text-[11px] font-semibold text-zinc-300 transition-colors hover:text-white"
            href={seasonHref("/", season)}
          >
            <ArrowLeft size={14} />
            Back to Home
          </Link>
        </div>
      </section>
    </DashboardShell>
  );
}
