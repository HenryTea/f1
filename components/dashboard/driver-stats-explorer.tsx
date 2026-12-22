"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { DriverAvatar } from "@/components/dashboard/driver-avatar";
import { NationalityFlag } from "@/components/dashboard/nationality-flag";
import { TeamLogo } from "@/components/dashboard/team-logo";
import { getCountryFlagCode } from "@/lib/nationality";
import type {
  AnalyticsRaceResultRow,
  DriverAnalyticsRow,
} from "@/lib/analytics-data";

type SessionFilter = "combined" | "race" | "sprint";
type DriverStatsExplorerProps = {
  drivers: DriverAnalyticsRow[];
  initialDriverId: string | null;
  previousResults: AnalyticsRaceResultRow[];
  raceResults: AnalyticsRaceResultRow[];
  season: string;
};

function number(value: number | string | null | undefined) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function classified(result: AnalyticsRaceResultRow) {
  return result.status === "Finished" || /^\+\d+\s+Lap/i.test(result.status ?? "");
}

function Panel({
  title,
  subtitle,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`min-w-0 overflow-hidden rounded-xl border border-white/[0.07] bg-[#101318] ${className}`}>
      <header className="border-b border-white/[0.06] px-4 py-3.5">
        <h2 className="text-[11px] font-semibold text-zinc-100">{title}</h2>
        {subtitle && <p className="mt-1 text-[9px] text-zinc-600">{subtitle}</p>}
      </header>
      {children}
    </section>
  );
}

function TooltipBox({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number | string; color?: string }>;
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border border-white/10 bg-[#080a0d] p-3 shadow-xl">
      <p className="mb-2 text-[10px] font-semibold text-zinc-200">{label}</p>
      {payload.map((item, index) => (
        <p className="font-mono text-[9px] text-zinc-300" key={`${item.name}-${index}`} style={{ color: item.color }}>
          {item.name}: {Number(item.value ?? 0).toFixed(1)}
        </p>
      ))}
    </div>
  );
}

function MetricCard({
  label,
  value,
  suffix,
  events,
  color,
}: {
  label: string;
  value: string | number;
  suffix?: string;
  events: AnalyticsRaceResultRow[];
  color: string;
}) {
  const byRound = new Map<number, number>();
  for (const event of events) {
    byRound.set(event.round_number, (byRound.get(event.round_number) ?? 0) + number(event.points));
  }
  const rounds = [...byRound.entries()].sort(([a], [b]) => a - b);
  const max = Math.max(1, ...rounds.map(([, points]) => points));
  return (
    <div className="rounded-xl border border-white/[0.07] bg-[#101318] p-4">
      <p className="text-[8px] font-bold uppercase tracking-[0.14em] text-zinc-600">{label}</p>
      <p className="mt-2 font-mono text-[23px] font-semibold leading-none text-zinc-100">
        {value}<span className="ml-1 text-[9px] font-medium text-zinc-500">{suffix}</span>
      </p>
      <div aria-label={`${label} by round`} className="mt-4 flex h-7 items-end gap-[3px]">
        {rounds.length ? rounds.map(([round, points]) => (
          <span
            className="min-w-[3px] flex-1 rounded-t-sm"
            key={round}
            style={{
              height: `${Math.max(12, (points / max) * 100)}%`,
              backgroundColor: events.some(
                (event) =>
                  event.round_number === round &&
                  event.session_type === "race" &&
                  !classified(event),
              )
                ? "#e10600"
                : color,
              opacity: points > 0 ? 0.9 : 0.24,
            }}
            title={`Round ${round}: ${points} points`}
          />
        )) : <span className="text-[9px] text-zinc-600">No session data</span>}
      </div>
    </div>
  );
}

function RingChart({
  values,
}: {
  values: Array<{ label: string; value: number; total: number; color: string }>;
}) {
  return (
    <div className="flex min-h-[230px] items-center justify-center gap-6 px-4 py-5">
      <svg aria-label="Season performance rings" className="h-40 w-40 -rotate-90" role="img" viewBox="0 0 120 120">
        {values.map((item, index) => {
          const radius = 48 - index * 8;
          const circumference = 2 * Math.PI * radius;
          const ratio = item.total ? Math.max(0, Math.min(1, item.value / item.total)) : 0;
          return (
            <g key={item.label}>
              <circle cx="60" cy="60" fill="none" r={radius} stroke="rgba(255,255,255,.06)" strokeWidth="5" />
              <circle
                cx="60"
                cy="60"
                fill="none"
                r={radius}
                stroke={item.color}
                strokeDasharray={`${circumference * ratio} ${circumference}`}
                strokeLinecap="round"
                strokeWidth="5"
              />
            </g>
          );
        })}
      </svg>
      <div className="space-y-2">
        {values.map((item) => (
          <div className="flex items-center gap-2 text-[9px]" key={item.label}>
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
            <span className="w-20 text-zinc-500">{item.label}</span>
            <span className="font-mono text-zinc-200">{item.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function GridToFinish({ rows }: { rows: AnalyticsRaceResultRow[] }) {
  const raceRows = rows.filter(
    (row) =>
      row.session_type === "race" &&
      row.grid_position !== null &&
      row.grid_position > 0 &&
      row.grid_position <= 20,
  );
  const height = 230;
  const yFor = (position: number) => 15 + ((position - 1) / 20) * (height - 30);
  const flows = new Map<string, { grid: number; finish: number; count: number }>();
  for (const row of raceRows) {
    const grid = Number(row.grid_position);
    const finish = classified(row) && row.position_number
      ? Math.min(20, Number(row.position_number))
      : 21;
    const key = `${grid}:${finish}`;
    const flow = flows.get(key) ?? { grid, finish, count: 0 };
    flow.count += 1;
    flows.set(key, flow);
  }
  if (!raceRows.length) {
    return <div className="grid h-[230px] place-items-center text-[10px] text-zinc-600">Grid-to-finish data appears after race results sync.</div>;
  }
  const tierColor = (finish: number) =>
    finish === 1 ? "#facc15" : finish === 2 ? "#cbd5e1" : finish === 3 ? "#d97706" : finish <= 10 ? "#60a5fa" : "#52525b";
  return (
    <div className="overflow-x-auto px-3 py-3">
      <svg aria-label="Starting grid to race finish flow" className="min-w-[430px]" role="img" viewBox={`0 0 450 ${height}`}>
        {[1, 5, 10, 15, 20].map((position) => (
          <g key={position}>
            <text fill="#71717a" fontSize="8" textAnchor="end" x="38" y={yFor(position) + 3}>P{position}</text>
            <text fill="#71717a" fontSize="8" x="410" y={yFor(position) + 3}>P{position}</text>
          </g>
        ))}
        <text fill="#71717a" fontSize="8" x="407" y={yFor(21) + 3}>DNF</text>
        {[...flows.values()].map((flow) => (
          <path
            d={`M 48 ${yFor(flow.grid)} C 180 ${yFor(flow.grid)}, 270 ${yFor(flow.finish)}, 398 ${yFor(flow.finish)}`}
            fill="none"
            key={`${flow.grid}-${flow.finish}`}
            opacity={0.28 + Math.min(flow.count, 4) * 0.12}
            stroke={tierColor(flow.finish)}
            strokeWidth={Math.max(1, Math.min(5, flow.count * 1.25))}
          />
        ))}
        <text fill="#a1a1aa" fontSize="8" textAnchor="middle" x="48" y="10">GRID</text>
        <text fill="#a1a1aa" fontSize="8" textAnchor="middle" x="398" y="10">FINISH</text>
      </svg>
    </div>
  );
}

export function DriverStatsExplorer({
  drivers,
  initialDriverId,
  previousResults,
  raceResults,
  season,
}: DriverStatsExplorerProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [selectedId, setSelectedId] = useState(
    drivers.some((driver) => driver.driver_id === initialDriverId)
      ? initialDriverId ?? drivers[0]?.driver_id ?? ""
      : drivers[0]?.driver_id ?? "",
  );
  const [session, setSession] = useState<SessionFilter>("combined");
  const selected = drivers.find((driver) => driver.driver_id === selectedId) ?? drivers[0];
  const selectedRows = useMemo(
    () => raceResults.filter((row) => row.driver_id === selected?.driver_id),
    [raceResults, selected],
  );
  const filteredRows = selectedRows.filter(
    (row) => session === "combined" || row.session_type === session,
  );
  const raceOnlyRows = selectedRows.filter((row) => row.session_type === "race");
  const teamDrivers = drivers.filter(
    (driver) => driver.constructor_id && driver.constructor_id === selected?.constructor_id,
  );
  const teammateRows = teamDrivers.filter((driver) => driver.driver_id !== selected?.driver_id);
  const teamPoints = teamDrivers.reduce((sum, driver) => sum + number(driver.points), 0);
  const teamShare = teamPoints ? (number(selected?.points) / teamPoints) * 100 : 0;
  const starts = filteredRows.length;
  const points = filteredRows.reduce((sum, row) => sum + number(row.points), 0);
  const wins = filteredRows.filter((row) => row.position_number === 1).length;
  const podiums = filteredRows.filter(
    (row) => row.position_number !== null && row.position_number <= 3,
  ).length;
  const poles =
    session === "sprint"
      ? 0
      : raceOnlyRows.filter((row) => row.qualifying_position === 1).length;
  const finishRows = filteredRows.filter(
    (row) => classified(row) && row.position_number !== null,
  );
  const finishPositions = finishRows.map((row) => Number(row.position_number));
  const averageFinish = finishPositions.length
    ? finishPositions.reduce((sum, position) => sum + position, 0) / finishPositions.length
    : null;
  const inPoints = filteredRows.filter(
    (row) => row.position_number !== null && row.position_number <= 10,
  ).length;
  const outOfPoints = Math.max(0, starts - inPoints);
  const leader = drivers[0];
  const second = drivers[1];
  const currentPosition = drivers.findIndex(
    (driver) => driver.driver_id === selected?.driver_id,
  );
  const gap = currentPosition <= 0
    ? Math.max(0, number(selected?.points) - number(second?.points))
    : Math.max(0, number(leader?.points) - number(selected?.points));
  const teammatePoints = teammateRows.reduce((sum, driver) => sum + number(driver.points), 0);
  const pointsBySelectedSession = (driverId: string) =>
    raceResults
      .filter(
        (row) =>
          row.driver_id === driverId &&
          (session === "combined" || row.session_type === session),
      )
      .reduce((sum, row) => sum + number(row.points), 0);
  const selectedAveragePoints = starts ? points / starts : 0;
  const teammateAveragePoints = teammateRows.length
    ? teammateRows.reduce((sum, driver) => sum + pointsBySelectedSession(driver.driver_id), 0) /
      Math.max(
        1,
        raceResults.filter(
          (row) =>
            teammateRows.some((driver) => driver.driver_id === row.driver_id) &&
            (session === "combined" || row.session_type === session),
        ).length,
      )
    : null;

  const progression = useMemo(() => {
    const byRound = (rows: AnalyticsRaceResultRow[], driverId: string | undefined) => {
      const totals = new Map<number, number>();
      if (!driverId) return totals;
      for (const row of rows) {
        if (row.driver_id === driverId) {
          totals.set(row.round_number, (totals.get(row.round_number) ?? 0) + number(row.points));
        }
      }
      return totals;
    };
    const thisYear = byRound(raceResults, selected?.driver_id);
    const lastYear = byRound(previousResults, selected?.driver_id);
    let currentTotal = 0;
    let previousTotal = 0;
    const rounds = [...new Set([...thisYear.keys(), ...lastYear.keys()])].sort((a, b) => a - b);
    return rounds.map((round) => {
      currentTotal += thisYear.get(round) ?? 0;
      previousTotal += lastYear.get(round) ?? 0;
      return {
        round: `R${round}`,
        current: currentTotal,
        previous: lastYear.size ? previousTotal : null,
      };
    });
  }, [previousResults, raceResults, selected]);

  const finishDistribution = Array.from({ length: 20 }, (_, index) => {
    const position = index + 1;
    return {
      position: `P${position}`,
      count: finishPositions.filter((finish) => finish === position).length,
      fill: position === 1 ? "#facc15" : position <= 3 ? "#60a5fa" : position <= 10 ? "#22d3ee" : "#52525b",
    };
  }).filter((item) => item.count > 0);
  if (outOfPoints > 0) finishDistribution.push({ position: "NC", count: outOfPoints, fill: "#52525b" });

  const sessionBars = filteredRows
    .slice()
    .sort((a, b) => a.round_number - b.round_number || a.session_type.localeCompare(b.session_type))
    .map((row) => ({
      ...row,
      label: row.session_type === "sprint" ? `R${row.round_number} · S` : `R${row.round_number}`,
      maxPoints: row.session_type === "sprint" ? 8 : 25,
    }));
  const maxFinish = Math.max(20, finishDistribution.reduce((max, row) => Math.max(max, row.count), 0));
  const rings = [
    { label: "In points", value: inPoints, total: starts, color: "#22d3ee" },
    { label: "Podiums", value: podiums, total: starts, color: "#60a5fa" },
    { label: "Wins", value: wins, total: starts, color: "#facc15" },
    { label: "Poles", value: poles, total: Math.max(1, raceOnlyRows.length), color: "#c084fc" },
    { label: "DNF / DSQ", value: filteredRows.filter((row) => !classified(row)).length, total: starts, color: "#f87171" },
  ];

  if (!selected) return null;
  const color =
    selected.team_color && /^#[\da-f]{6}$/i.test(selected.team_color)
      ? selected.team_color
      : "#e10600";
  const changeDriver = (driverId: string) => {
    setSelectedId(driverId);
    const query = new URLSearchParams({ season, driver: driverId });
    router.replace(`${pathname}?${query.toString()}`, { scroll: false });
  };
  const finishRate = starts ? Math.round((inPoints / starts) * 100) : 0;

  return (
    <div className="space-y-4">
      <section
        className="relative overflow-hidden rounded-xl border border-white/[0.08] p-5 sm:p-6"
        style={{ background: `radial-gradient(ellipse at 10% 10%, ${color}35, transparent 45%), linear-gradient(110deg, #171b22, #0b0d11)` }}
      >
        <div className="absolute right-4 top-4 hidden opacity-20 sm:block"><TeamLogo color={color} name={selected.constructor_name ?? "F1"} src={selected.logo_url} /></div>
        <div className="relative flex flex-wrap items-center gap-4 sm:gap-6">
          <DriverAvatar accent={color} name={selected.driver_name} src={selected.headshot_url} />
          <div className="min-w-0 flex-1">
            <p className="text-[9px] font-bold uppercase tracking-[0.16em]" style={{ color }}>Driver profile · {season}</p>
            <h1 className="mt-2 text-2xl font-black tracking-tight text-white">{selected.driver_name}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[10px] text-zinc-400">
              <span className="rounded border border-white/10 bg-black/20 px-2 py-1 font-mono text-zinc-200">{selected.code ?? "F1"}</span>
              <span>{selected.constructor_name ?? "Team not listed"}</span>
              <span>·</span><span>#{selected.permanent_number ?? "—"}</span>
            </div>
          </div>
          <div className="flex min-w-28 items-end gap-5 sm:pr-2">
            <div className="text-right">
              <p className="text-[8px] font-bold uppercase tracking-[0.13em] text-zinc-500">Championship</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-white">P{selected.position_number ?? currentPosition + 1}</p>
            </div>
            <div className="text-right">
              <p className="text-[8px] font-bold uppercase tracking-[0.13em] text-zinc-500">Points</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-white">{number(selected.points)}</p>
            </div>
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-lg border border-white/[0.08] bg-[#101318] p-1" role="group" aria-label="Filter session type">
          {([
            ["combined", "Combined"],
            ["race", "Race"],
            ["sprint", "Sprint race"],
          ] as const).map(([key, label]) => (
            <button
              aria-pressed={session === key}
              className={`rounded-md px-3 py-1.5 text-[9px] font-semibold transition ${session === key ? "bg-white/10 text-white" : "text-zinc-500 hover:text-zinc-200"}`}
              key={key}
              onClick={() => setSession(key)}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-[9px] text-zinc-500">
          Driver
          <select
            aria-label="Choose driver"
            className="h-9 min-w-48 rounded-lg border border-white/[0.09] bg-[#0b0d11] px-3 text-[10px] text-zinc-200 outline-none focus:border-white/20"
            onChange={(event) => changeDriver(event.target.value)}
            value={selected.driver_id}
          >
            {drivers.map((driver) => (
              <option key={driver.driver_id} value={driver.driver_id}>{driver.driver_name}</option>
            ))}
          </select>
        </label>
      </div>

      <section aria-label={`${selected.driver_name} ${session} key performance indicators`} className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <MetricCard color={color} events={filteredRows} label="Wins" value={wins} />
        <MetricCard color="#60a5fa" events={filteredRows} label="Podiums" value={podiums} />
        <MetricCard color="#22d3ee" events={filteredRows} label="Points" suffix={starts ? `Avg. ${(points / starts).toFixed(1)}` : ""} value={points} />
        <MetricCard color="#c084fc" events={session === "sprint" ? [] : raceOnlyRows} label="Poles" value={poles} />
      </section>

      <section aria-label="Driver comparisons" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        <div className="rounded-xl border border-white/[0.07] bg-[#101318] p-4">
          <p className="text-[8px] font-bold uppercase tracking-[0.13em] text-zinc-600">{currentPosition <= 0 ? "Lead over P2" : "Gap to leader"}</p>
          <p className="mt-2 font-mono text-xl text-zinc-100">{gap.toFixed(1)} <span className="text-[9px] text-zinc-500">PTS</span></p>
        </div>
        <div className="rounded-xl border border-white/[0.07] bg-[#101318] p-4">
          <p className="text-[8px] font-bold uppercase tracking-[0.13em] text-zinc-600">Team share</p>
          <p className="mt-2 font-mono text-xl text-zinc-100">{teamShare.toFixed(1)}<span className="text-[9px] text-zinc-500">%</span></p>
          <div className="mt-2 h-1 overflow-hidden rounded bg-white/[0.06]"><span className="block h-full rounded" style={{ width: `${Math.min(100, teamShare)}%`, backgroundColor: color }} /></div>
        </div>
        <div className="rounded-xl border border-white/[0.07] bg-[#101318] p-4">
          <p className="text-[8px] font-bold uppercase tracking-[0.13em] text-zinc-600">Lead vs teammate</p>
          <p className="mt-2 font-mono text-xl text-zinc-100">{teammateRows.length ? (number(selected.points) - teammatePoints / teammateRows.length).toFixed(1) : "—"} <span className="text-[9px] text-zinc-500">PTS</span></p>
        </div>
        <div className="rounded-xl border border-white/[0.07] bg-[#101318] p-4">
          <p className="text-[8px] font-bold uppercase tracking-[0.13em] text-zinc-600">Avg. points vs teammate</p>
          <p className="mt-2 font-mono text-xl text-zinc-100">{selectedAveragePoints.toFixed(1)} <span className="text-[9px] text-zinc-500">vs {teammateAveragePoints?.toFixed(1) ?? "—"}</span></p>
        </div>
      </section>

      <section className="grid gap-3 xl:grid-cols-3">
        <Panel subtitle="Season rates by start" title="Season performance">
          <RingChart values={rings} />
        </Panel>
        <Panel subtitle={`${inPoints} in points · ${outOfPoints} outside points`} title="Finishes in the points">
          <div className="flex min-h-[230px] items-center justify-center gap-5 p-5">
            <div className="relative h-36 w-36">
              <ResponsiveContainer height="100%" width="100%">
                <PieChart>
                  <Pie data={[{ name: "Points", value: inPoints }, { name: "Outside", value: outOfPoints }]} dataKey="value" innerRadius={43} outerRadius={62} paddingAngle={3} stroke="none">
                    <Cell fill="#22d3ee" />
                    <Cell fill="#343943" />
                  </Pie>
                  <Tooltip content={<TooltipBox />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 grid place-items-center">
                <span className="font-mono text-xl text-white">{finishRate}%</span>
              </div>
            </div>
            <div className="space-y-3 text-[9px]">
              <p><span className="mr-2 inline-block h-2 w-2 rounded-full bg-cyan-400" />In points <strong className="ml-2 font-mono text-zinc-200">{inPoints}</strong></p>
              <p><span className="mr-2 inline-block h-2 w-2 rounded-full bg-zinc-700" />Outside <strong className="ml-2 font-mono text-zinc-200">{outOfPoints}</strong></p>
            </div>
          </div>
        </Panel>
        <Panel subtitle={`Best ${finishPositions.length ? `P${Math.min(...finishPositions)}` : "—"} · Average ${averageFinish?.toFixed(1) ?? "—"}`} title="Finish position distribution">
          <div className="h-[230px] px-2 py-3">
            {finishDistribution.length ? (
              <ResponsiveContainer height="100%" width="100%">
                <BarChart data={finishDistribution} layout="vertical" margin={{ left: 0, right: 12, top: 0, bottom: 0 }}>
                  <XAxis axisLine={false} domain={[0, maxFinish]} tick={{ fill: "#71717a", fontSize: 8 }} tickLine={false} type="number" />
                  <YAxis axisLine={false} dataKey="position" tick={{ fill: "#a1a1aa", fontSize: 8 }} tickLine={false} type="category" width={34} />
                  <Tooltip content={<TooltipBox />} />
                  <Bar dataKey="count" name="Finishes" radius={[0, 3, 3, 0]}>
                    {finishDistribution.map((row) => <Cell fill={row.fill} key={row.position} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : <div className="grid h-full place-items-center text-[10px] text-zinc-600">No classified finishes yet.</div>}
          </div>
        </Panel>
      </section>

      <section className="grid gap-3 xl:grid-cols-2">
        <div className="space-y-3">
          <Panel subtitle="Cumulative points by round" title="Points evolution vs previous season">
            <div className="h-[230px] px-2 py-3">
              {progression.length ? (
                <ResponsiveContainer height="100%" width="100%">
                  <LineChart data={progression} margin={{ left: -18, right: 8, top: 8, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(255,255,255,.05)" vertical={false} />
                    <XAxis axisLine={false} dataKey="round" tick={{ fill: "#71717a", fontSize: 8 }} tickLine={false} />
                    <YAxis axisLine={false} tick={{ fill: "#71717a", fontSize: 8 }} tickLine={false} />
                    <Tooltip content={<TooltipBox />} />
                    <Line dataKey="current" name={season} stroke={color} strokeWidth={2} dot={false} type="monotone" />
                    <Line dataKey="previous" name={`${Number(season) - 1}`} stroke="#71717a" strokeDasharray="4 4" strokeWidth={1.5} dot={false} type="monotone" />
                  </LineChart>
                </ResponsiveContainer>
              ) : <div className="grid h-full place-items-center text-[10px] text-zinc-600">Points trajectory is available after race results sync.</div>}
            </div>
          </Panel>
          <Panel subtitle="Starting grid position flowing to race finish" title="Starting grid to race finish">
            <GridToFinish rows={raceOnlyRows} />
          </Panel>
        </div>
        <Panel subtitle={`${points.toFixed(1)} points across ${starts} ${session === "combined" ? "sessions" : "events"}`} title="Points scored per session">
          <div className="max-h-[485px] space-y-3 overflow-auto p-4">
            {sessionBars.length ? sessionBars.map((row) => (
              <div className="grid grid-cols-[56px_1fr_36px] items-center gap-3" key={`${row.race_id}-${row.session_type}`}>
                <div className="flex items-center gap-1.5">
                  <NationalityFlag code={getCountryFlagCode(row.country)} nationality={row.country} />
                  <span className="font-mono text-[8px] text-zinc-500">{row.label}</span>
                </div>
                <div className="min-w-0">
                  <div className={`h-2 overflow-hidden rounded-full ${row.session_type === "sprint" ? "border border-dashed border-white/15 bg-white/[0.02]" : "bg-white/[0.04]"}`}>
                    <span className="block h-full rounded-full" style={{ width: `${Math.min(100, Math.max(0, (number(row.points) / row.maxPoints) * 100))}%`, backgroundColor: row.session_type === "sprint" ? "#22d3ee" : color }} />
                  </div>
                </div>
                <span className="text-right font-mono text-[9px] text-zinc-300">{number(row.points)}</span>
              </div>
            )) : <p className="py-12 text-center text-[10px] text-zinc-600">Session points appear after this season is synced.</p>}
          </div>
        </Panel>
      </section>
    </div>
  );
}
