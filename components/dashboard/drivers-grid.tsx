"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, BadgeInfo, X } from "lucide-react";
import { DriverAvatar } from "@/components/dashboard/driver-avatar";
import { TeamLogo } from "@/components/dashboard/team-logo";
import type { DriverAnalyticsRow } from "@/lib/analytics-data";
import type { DriverProfileScore } from "@/lib/analytics/driver-profile";

function ScoreBadge({ score }: { score: DriverProfileScore | undefined }) {
  if (!score) return <span className="font-mono text-xs text-zinc-500">—</span>;
  const gradeColors: Record<DriverProfileScore["grade"], string> = {
    A: "text-emerald-300 border-emerald-300/20 bg-emerald-300/10",
    B: "text-teal-300 border-teal-300/20 bg-teal-300/10",
    C: "text-amber-300 border-amber-300/20 bg-amber-300/10",
    D: "text-orange-300 border-orange-300/20 bg-orange-300/10",
    F: "text-rose-300 border-rose-300/20 bg-rose-300/10",
  };
  return (
    <span className="inline-flex items-center gap-1.5 font-mono text-xs text-zinc-200">
      {score.sps}
      <span className={`rounded border px-1.5 py-0.5 text-[9px] ${gradeColors[score.grade]}`}>
        {score.grade}
      </span>
    </span>
  );
}

export function DriversGrid({
  drivers,
  scores,
  season,
}: {
  drivers: DriverAnalyticsRow[];
  scores: Record<string, DriverProfileScore>;
  season: string;
}) {
  const [showFormula, setShowFormula] = useState(false);

  return (
    <>
      <div className="mb-4 flex items-center justify-end">
        <button
          className="inline-flex items-center gap-2 rounded-lg border border-white/10 bg-white/[0.025] px-3 py-2 text-[10px] font-semibold text-zinc-300 transition hover:border-white/20 hover:text-white"
          onClick={() => setShowFormula(true)}
          type="button"
        >
          <BadgeInfo aria-hidden="true" size={14} />
          How scores work?
        </button>
      </div>
      {drivers.length ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {drivers.map((driver, index) => {
            const color =
              driver.team_color && /^#[\da-f]{6}$/i.test(driver.team_color)
                ? driver.team_color
                : "#e10600";
            const lastName = driver.driver_name.split(" ").slice(-1)[0];
            return (
              <article
                className="group relative min-h-[230px] overflow-hidden rounded-xl border border-white/[0.08] bg-[#101318] transition hover:-translate-y-0.5 hover:border-white/20"
                key={driver.driver_id}
                style={{
                  background: `radial-gradient(ellipse at 90% 10%, ${color}30, transparent 44%), linear-gradient(145deg, #171b22, #0b0d11)`,
                }}
              >
                {driver.logo_url && (
                  <div className="absolute right-3 top-3 opacity-[0.07]">
                    <TeamLogo color={color} name={driver.constructor_name ?? "F1"} src={driver.logo_url} />
                  </div>
                )}
                <div
                  aria-hidden="true"
                  className="absolute inset-y-0 left-0 w-[3px]"
                  style={{ backgroundColor: color }}
                />
                <Link
                  aria-label={`View ${driver.driver_name} statistics`}
                  className="absolute inset-0 z-10"
                  href={`/driver-stats?season=${season}&driver=${encodeURIComponent(driver.driver_id)}`}
                />
                <div className="relative z-[1] flex min-h-[230px] flex-col p-5 pointer-events-none">
                  <div className="flex items-start justify-between gap-2 pr-20">
                    <div className="min-w-0">
                      <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-500">
                        {driver.constructor_name ?? "Team not listed"}
                      </p>
                      <h2 className="mt-2 truncate text-[25px] font-black uppercase italic tracking-[-0.04em]" style={{ color }}>
                        {lastName}
                      </h2>
                      <p className="mt-1 truncate text-[11px] text-zinc-300">
                        {driver.driver_name}
                      </p>
                    </div>
                    <span className="rounded-md border border-white/10 bg-black/20 px-2 py-1 font-mono text-[11px] text-zinc-300">
                      {driver.permanent_number ?? `P${driver.position_number ?? index + 1}`}
                    </span>
                  </div>
                  <div className="mt-auto flex items-end justify-between gap-3 border-t border-white/[0.08] pt-4 pr-24">
                    <div>
                      <p className="text-[8px] font-bold uppercase tracking-[0.13em] text-zinc-500">
                        SPS · Season performance
                      </p>
                      <div className="mt-1"><ScoreBadge score={scores[driver.driver_id]} /></div>
                    </div>
                    <div>
                      <p className="text-[8px] font-bold uppercase tracking-[0.13em] text-zinc-500">
                        TMS · Teammate
                      </p>
                      <div className="mt-1">
                        {scores[driver.driver_id]?.tms === null ||
                        scores[driver.driver_id]?.tms === undefined ? (
                          <span className="text-xs text-zinc-500">No data</span>
                        ) : (
                          <span className="font-mono text-xs text-zinc-200">
                            {scores[driver.driver_id].tms}%
                          </span>
                        )}
                      </div>
                    </div>
                    <ArrowUpRight aria-hidden="true" className="absolute bottom-5 right-5 text-zinc-600 transition group-hover:text-white" size={15} />
                  </div>
                </div>
                <div className="pointer-events-none absolute bottom-3 right-3 opacity-90">
                  <DriverAvatar accent={color} name={driver.driver_name} src={driver.headshot_url} />
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-zinc-500">
          Driver profiles will appear after season data is synced.
        </p>
      )}

      {showFormula && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={(event) => {
            if (event.target === event.currentTarget) setShowFormula(false);
          }}
        >
          <section
            aria-labelledby="score-formula-title"
            aria-modal="true"
            className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#11151b] p-6 shadow-2xl"
            role="dialog"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[#ff4038]">Driver scoring</p>
                <h2 className="mt-2 text-lg font-semibold text-white" id="score-formula-title">How scores work</h2>
              </div>
              <button aria-label="Close score explanation" className="rounded-lg p-2 text-zinc-500 hover:bg-white/5 hover:text-white" onClick={() => setShowFormula(false)} type="button">
                <X size={16} />
              </button>
            </div>
            <div className="mt-5 space-y-4 text-xs leading-6 text-zinc-400">
              <p><strong className="text-zinc-200">SPS (0–100)</strong> combines race and sprint points share (35%), podium rate (30%), points-finish rate (20%), and average-finish quality (15%). Each rate is calculated from the selected season&apos;s synced race and sprint results.</p>
              <p><strong className="text-zinc-200">TMS (0–100)</strong> is the teammate head-to-head win rate across race finishes, qualifying, and sprint finishes. A tie counts as half a win. It is shown as unavailable until comparable teammate results exist.</p>
              <p className="text-[10px] text-zinc-500">Scores use currently synced data and update after the next successful TiDB sync.</p>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
