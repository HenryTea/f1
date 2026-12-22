"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  AnalyticsRaceResultRow,
  DriverAnalyticsRow,
} from "@/lib/analytics-data";

function Metric({
  label,
  value,
  suffix,
}: {
  label: string;
  value: string | number;
  suffix?: string;
}) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#101318] p-4">
      <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
        {label}
      </p>
      <p className="mt-3 font-mono text-[24px] font-semibold leading-none text-zinc-100">
        {value}
        {suffix && (
          <span className="ml-1 text-[10px] font-medium text-zinc-500">
            {suffix}
          </span>
        )}
      </p>
    </div>
  );
}

export function DriverStatsExplorer({
  drivers,
  raceResults,
}: {
  drivers: DriverAnalyticsRow[];
  raceResults: AnalyticsRaceResultRow[];
}) {
  const [selectedId, setSelectedId] = useState(drivers[0]?.driver_id ?? "");
  const selected =
    drivers.find((driver) => driver.driver_id === selectedId) ?? drivers[0];
  const progression = useMemo(() => {
    if (!selected) return [];
    let cumulativePoints = 0;
    return raceResults
      .filter((result) => result.driver_id === selected.driver_id)
      .sort((left, right) => left.round_number - right.round_number)
      .map((result) => {
        cumulativePoints += Number(result.points) || 0;
        return {
          round: `R${result.round_number}`,
          race: result.race_name,
          points: cumulativePoints,
        };
      });
  }, [raceResults, selected]);

  if (!selected) return null;

  return (
    <div className="space-y-4">
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.07] bg-[#101318] p-4">
        <div>
          <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
            Selected driver
          </p>
          <p className="mt-1 text-[13px] font-semibold text-zinc-100">
            {selected.driver_name}
          </p>
        </div>
        <label className="relative">
          <span className="sr-only">Choose driver</span>
          <select
            aria-label="Choose driver"
            className="h-9 min-w-48 rounded-lg border border-white/[0.09] bg-[#0b0d11] px-3 text-[11px] text-zinc-200 outline-none focus:border-white/20"
            onChange={(event) => setSelectedId(event.target.value)}
            value={selected.driver_id}
          >
            {drivers.map((driver) => (
              <option key={driver.driver_id} value={driver.driver_id}>
                {driver.driver_name}
              </option>
            ))}
          </select>
        </label>
      </section>

      <section
        aria-label={`${selected.driver_name} season statistics`}
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6"
      >
        <Metric label="Wins" value={selected.wins} />
        <Metric label="Podiums" value={selected.podiums} />
        <Metric label="Poles" value={selected.poles} />
        <Metric label="DNFs" value={selected.dnfs} />
        <Metric
          label="Average finish"
          value={
            selected.average_finish === null
              ? "—"
              : selected.average_finish.toFixed(1)
          }
        />
        <Metric
          label="Completion rate"
          value={
            selected.starts
              ? Math.round((selected.completed / selected.starts) * 100)
              : 0
          }
          suffix="%"
        />
      </section>

      <section className="rounded-xl border border-white/[0.07] bg-[#101318] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
              Championship
            </p>
            <h2 className="mt-1 text-[13px] font-semibold text-zinc-100">
              Points progression
            </h2>
          </div>
          <span className="font-mono text-[11px] text-zinc-400">
            {selected.points.toLocaleString()} pts
          </span>
        </div>
        {progression.length ? (
          <div className="mt-5 h-64 w-full">
            <ResponsiveContainer height="100%" width="100%">
              <LineChart data={progression} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
                <CartesianGrid stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  axisLine={false}
                  dataKey="round"
                  tick={{ fill: "#71717a", fontSize: 9 }}
                  tickLine={false}
                />
                <YAxis
                  axisLine={false}
                  tick={{ fill: "#71717a", fontSize: 9 }}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0b0d11",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 8,
                    color: "#e4e4e7",
                    fontSize: 11,
                  }}
                  formatter={(value) => [`${value} pts`, "Cumulative"]}
                  labelFormatter={(label, payload) =>
                    payload[0]?.payload?.race ?? label
                  }
                />
                <Line
                  activeDot={{ r: 4, fill: "#e10600" }}
                  dataKey="points"
                  dot={false}
                  stroke="#e10600"
                  strokeWidth={2}
                  type="monotone"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="mt-5 rounded-lg border border-dashed border-white/[0.08] p-6 text-center text-[11px] text-zinc-500">
            Race-by-race points will appear after race results are synced.
          </p>
        )}
      </section>
    </div>
  );
}
