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
}: {
  label: string;
  value: string | number;
}) {
  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#101318] p-4">
      <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
        {label}
      </p>
      <p className="mt-3 font-mono text-[23px] font-semibold leading-none text-zinc-100">
        {value}
      </p>
    </div>
  );
}

function SelectDriver({
  label,
  drivers,
  value,
  onChange,
}: {
  label: string;
  drivers: DriverAnalyticsRow[];
  value: string;
  onChange: (driverId: string) => void;
}) {
  return (
    <label className="min-w-0 flex-1">
      <span className="mb-1.5 block text-[9px] font-semibold uppercase tracking-[0.13em] text-zinc-600">
        {label}
      </span>
      <select
        aria-label={label}
        className="h-10 w-full rounded-lg border border-white/[0.09] bg-[#0b0d11] px-3 text-[11px] text-zinc-200 outline-none focus:border-white/20"
        onChange={(event) => onChange(event.target.value)}
        value={value}
      >
        {drivers.map((driver) => (
          <option key={driver.driver_id} value={driver.driver_id}>
            {driver.driver_name}
          </option>
        ))}
      </select>
    </label>
  );
}

export function HeadToHeadExplorer({
  drivers,
  raceResults,
}: {
  drivers: DriverAnalyticsRow[];
  raceResults: AnalyticsRaceResultRow[];
}) {
  const [firstId, setFirstId] = useState(drivers[0]?.driver_id ?? "");
  const [secondId, setSecondId] = useState(drivers[1]?.driver_id ?? "");
  const first = drivers.find((driver) => driver.driver_id === firstId) ?? drivers[0];
  const second =
    drivers.find((driver) => driver.driver_id === secondId) ??
    drivers.find((driver) => driver.driver_id !== first?.driver_id);

  const comparison = useMemo(() => {
    if (!first || !second) return { chart: [], qualifying: "0–0", race: "0–0" };
    const rounds = new Map<
      number,
      {
        race: string;
        firstPosition: number | null;
        secondPosition: number | null;
        firstQualifying: number | null;
        secondQualifying: number | null;
        firstPoints: number;
        secondPoints: number;
      }
    >();

    for (const result of raceResults) {
      let entry = rounds.get(result.round_number);
      if (!entry) {
        entry = {
          race: result.race_name,
          firstPosition: null,
          secondPosition: null,
          firstQualifying: null,
          secondQualifying: null,
          firstPoints: 0,
          secondPoints: 0,
        };
        rounds.set(result.round_number, entry);
      }
      const position = Number(result.position_number);
      const qualifyingPosition = Number(result.qualifying_position);
      if (result.driver_id === first.driver_id) {
        entry.firstPosition =
          result.position_number !== null && Number.isFinite(position)
            ? position
            : null;
        entry.firstQualifying =
          result.qualifying_position !== null &&
          Number.isFinite(qualifyingPosition)
          ? qualifyingPosition
          : null;
        entry.firstPoints = Number(result.points) || 0;
      }
      if (result.driver_id === second.driver_id) {
        entry.secondPosition =
          result.position_number !== null && Number.isFinite(position)
            ? position
            : null;
        entry.secondQualifying =
          result.qualifying_position !== null &&
          Number.isFinite(qualifyingPosition)
          ? qualifyingPosition
          : null;
        entry.secondPoints = Number(result.points) || 0;
      }
    }

    let qualifyingFirst = 0;
    let qualifyingSecond = 0;
    let raceFirst = 0;
    let raceSecond = 0;
    const chart = [...rounds.entries()]
      .sort(([left], [right]) => left - right)
      .map(([round, result]) => {
        if (
          result.firstQualifying !== null &&
          result.secondQualifying !== null &&
          result.firstQualifying !== result.secondQualifying
        ) {
          if (result.firstQualifying < result.secondQualifying) qualifyingFirst += 1;
          else qualifyingSecond += 1;
        }
        if (
          result.firstPosition !== null &&
          result.secondPosition !== null &&
          result.firstPosition !== result.secondPosition
        ) {
          if (result.firstPosition < result.secondPosition) raceFirst += 1;
          else raceSecond += 1;
        }
        return {
          round: `R${round}`,
          race: result.race,
          [first.driver_id]: result.firstPoints,
          [second.driver_id]: result.secondPoints,
        };
      });

    return {
      chart,
      qualifying: `${qualifyingFirst}–${qualifyingSecond}`,
      race: `${raceFirst}–${raceSecond}`,
    };
  }, [first, raceResults, second]);

  if (!first || !second) {
    return (
      <p className="rounded-xl border border-dashed border-white/[0.08] bg-[#101318] p-8 text-center text-[11px] text-zinc-500">
        At least two drivers are needed for a head-to-head comparison.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <section className="flex flex-col gap-3 rounded-xl border border-white/[0.07] bg-[#101318] p-4 sm:flex-row">
        <SelectDriver
          drivers={drivers}
          label="Driver one"
          onChange={(id) => {
            setFirstId(id);
            if (id === second.driver_id) {
              setSecondId(
                drivers.find((driver) => driver.driver_id !== id)?.driver_id ??
                  "",
              );
            }
          }}
          value={first.driver_id}
        />
        <SelectDriver
          drivers={drivers.filter(
            (driver) => driver.driver_id !== first.driver_id,
          )}
          label="Driver two"
          onChange={setSecondId}
          value={second.driver_id}
        />
      </section>

      <section
        aria-label={`${first.driver_name} versus ${second.driver_name}`}
        className="grid grid-cols-2 gap-3 sm:grid-cols-4"
      >
        <Metric label="Qualifying H2H" value={comparison.qualifying} />
        <Metric label="Race finish H2H" value={comparison.race} />
        <Metric
          label={`${first.code ?? "Driver 1"} – ${second.code ?? "Driver 2"} points`}
          value={`${first.points}–${second.points}`}
        />
        <Metric
          label={`${first.code ?? "Driver 1"} – ${second.code ?? "Driver 2"} podiums`}
          value={`${first.podiums}–${second.podiums}`}
        />
      </section>

      <section className="rounded-xl border border-white/[0.07] bg-[#101318] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[9px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
              Race-by-race points
            </p>
            <h2 className="mt-1 text-[13px] font-semibold text-zinc-100">
              {first.driver_name} vs {second.driver_name}
            </h2>
          </div>
          <div className="flex gap-4 text-[9px] text-zinc-400">
            <span className="flex items-center gap-1.5">
              <i className="h-2 w-2 rounded-full bg-[#e10600]" />
              {first.code ?? first.driver_name}
            </span>
            <span className="flex items-center gap-1.5">
              <i className="h-2 w-2 rounded-full bg-[#38bdf8]" />
              {second.code ?? second.driver_name}
            </span>
          </div>
        </div>
        {comparison.chart.length ? (
          <div className="mt-5 h-64 w-full">
            <ResponsiveContainer height="100%" width="100%">
              <LineChart data={comparison.chart} margin={{ top: 8, right: 8, bottom: 0, left: -18 }}>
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
                  labelFormatter={(label, payload) =>
                    payload[0]?.payload?.race ?? label
                  }
                />
                <Line
                  dataKey={first.driver_id}
                  dot={false}
                  name={first.code ?? first.driver_name}
                  stroke="#e10600"
                  strokeWidth={2}
                  type="monotone"
                />
                <Line
                  dataKey={second.driver_id}
                  dot={false}
                  name={second.code ?? second.driver_name}
                  stroke="#38bdf8"
                  strokeWidth={2}
                  type="monotone"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <p className="mt-5 rounded-lg border border-dashed border-white/[0.08] p-6 text-center text-[11px] text-zinc-500">
            Race comparisons will appear once results are synced.
          </p>
        )}
      </section>
    </div>
  );
}
