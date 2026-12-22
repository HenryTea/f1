"use client";

import {
  CartesianGrid,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  AnalyticsRaceResultRow,
  DriverAnalyticsRow,
} from "@/lib/analytics-data";

function getLongestScoringStreak(results: AnalyticsRaceResultRow[]) {
  let current = 0;
  let longest = 0;
  for (const result of results) {
    if (Number(result.points) > 0) {
      current += 1;
      longest = Math.max(longest, current);
    } else {
      current = 0;
    }
  }
  return longest;
}

export function ConsistencyExplorer({
  drivers,
  raceResults,
}: {
  drivers: DriverAnalyticsRow[];
  raceResults: AnalyticsRaceResultRow[];
}) {
  const finishes = raceResults
    .filter((result) => result.position_number !== null)
    .map((result) => ({
      round: result.round_number,
      position: Number(result.position_number),
      driver: result.driver_name,
      race: result.race_name,
      points: Number(result.points) || 0,
    }));
  const maxPosition = Math.max(10, ...finishes.map((result) => result.position));

  return (
    <div className="space-y-4">
      <section className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#101318]">
        <div className="border-b border-white/[0.06] px-5 py-4 sm:px-6">
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
            Season performance
          </p>
          <h2 className="mt-1 text-[13px] font-semibold text-zinc-100">
            Finish consistency by driver
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left">
            <thead>
              <tr className="border-b border-white/[0.04] text-[8px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
                <th className="px-5 py-3 font-semibold sm:px-6">Driver</th>
                <th className="px-3 py-3 text-right font-semibold">Avg finish</th>
                <th className="px-3 py-3 text-right font-semibold">Std dev</th>
                <th className="px-3 py-3 text-right font-semibold">Scoring streak</th>
                <th className="px-5 py-3 text-right font-semibold sm:px-6">Completion</th>
              </tr>
            </thead>
            <tbody>
              {drivers.map((driver) => {
                const results = raceResults
                  .filter((result) => result.driver_id === driver.driver_id)
                  .sort((left, right) => left.round_number - right.round_number);
                const completion = driver.starts
                  ? Math.round((driver.completed / driver.starts) * 100)
                  : 0;
                return (
                  <tr
                    className="border-b border-white/[0.035] last:border-0 hover:bg-white/[0.018]"
                    key={driver.driver_id}
                  >
                    <td className="px-5 py-3.5 sm:px-6">
                      <div className="flex items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="h-4 w-[3px] rounded-full"
                          style={
                            driver.team_color
                              ? { backgroundColor: driver.team_color }
                              : undefined
                          }
                        />
                        <div>
                          <p className="text-[11px] font-semibold text-zinc-200">
                            {driver.driver_name}
                          </p>
                          <p className="mt-0.5 text-[8px] uppercase tracking-[0.12em] text-zinc-600">
                            {driver.constructor_name ?? "Team not listed"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-[10px] text-zinc-300">
                      {driver.average_finish === null
                        ? "—"
                        : driver.average_finish.toFixed(1)}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-[10px] text-zinc-400">
                      {driver.finish_stddev === null
                        ? "—"
                        : driver.finish_stddev.toFixed(2)}
                    </td>
                    <td className="px-3 py-3.5 text-right font-mono text-[10px] text-zinc-300">
                      {getLongestScoringStreak(results)} races
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-[10px] text-zinc-300 sm:px-6">
                      {completion}%
                    </td>
                  </tr>
                );
              })}
              {!drivers.length && (
                <tr>
                  <td
                    className="px-5 py-8 text-center text-[11px] text-zinc-500"
                    colSpan={5}
                  >
                    Driver consistency data will appear after a season sync.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-xl border border-white/[0.07] bg-[#101318] p-5">
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
            Classified finishes
          </p>
          <h2 className="mt-1 text-[13px] font-semibold text-zinc-100">
            Race-by-race position spread
          </h2>
        </div>
        {finishes.length ? (
          <div className="mt-5 h-80 w-full">
            <ResponsiveContainer height="100%" width="100%">
              <ScatterChart margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" />
                <XAxis
                  allowDecimals={false}
                  axisLine={false}
                  dataKey="round"
                  domain={[1, "dataMax"]}
                  name="Round"
                  tick={{ fill: "#71717a", fontSize: 9 }}
                  tickLine={false}
                  type="number"
                />
                <YAxis
                  allowDecimals={false}
                  axisLine={false}
                  dataKey="position"
                  domain={[1, maxPosition]}
                  name="Finish"
                  reversed
                  tick={{ fill: "#71717a", fontSize: 9 }}
                  tickLine={false}
                  type="number"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0b0d11",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 8,
                    color: "#e4e4e7",
                    fontSize: 11,
                  }}
                  formatter={(value, name) => [value, name]}
                  labelFormatter={(_, payload) =>
                    payload[0]?.payload?.race ?? "Race"
                  }
                />
                <Scatter
                  data={finishes}
                  fill="#ff4038"
                  name="Finish position"
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="mt-5 rounded-lg border border-dashed border-white/[0.08] p-6 text-center text-[11px] text-zinc-500">
            Finish positions will appear after race results are synced.
          </p>
        )}
      </section>
    </div>
  );
}
